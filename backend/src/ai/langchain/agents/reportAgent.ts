/**
 * reportAgent — LangChain Chain
 * 职责：将 SQL 统计数据转为 LLM narrative，并写入 ai_report_summaries
 * Agent 链路：Orchestrator → reportAgent → buildConsumptionReportData + narrateReport
 */
import { StringOutputParser } from '@langchain/core/output_parsers';
import { RunnableSequence } from '@langchain/core/runnables';
import { v4 as uuidv4 } from 'uuid';
import prisma from '../../../config/db.js';
import {
  buildConsumptionReportData,
  type ConsumptionReportData,
} from '../../../services/consumptionReportData.js';
import { createChatModelForUser } from '../models/modelFactory.js';
import { reportPrompt } from '../prompts/report.js';
import { logger } from '../../../utils/logger.js';

const NARRATIVE_LLM_TIMEOUT_MS = 25_000;

export interface ReportAgentResult {
  narrative: string;
  summaryId?: string;
  reportData: ConsumptionReportData;
  usedFallback: boolean;
}

/** 无 LLM 时的模板 narrative */
export function buildTemplateNarrative(report: ConsumptionReportData): string {
  const top = report.topCategories[0];
  const lines = [
    `${report.period} 期间总支出 ¥${report.totalExpense}，总收入 ¥${report.totalIncome}，储蓄率 ${report.savingsRate}%。`,
    top ? `最大支出类目为 ${top.name}（¥${top.total}，占 ${top.percentage}%）。` : '',
    report.suggestions[0] ?? '',
  ].filter(Boolean);
  return lines.join(' ');
}

/** 将 narrative 写入 ai_report_summaries */
async function saveReportSummary(
  userId: string,
  period: string,
  narrative: string,
  reportJson: object,
): Promise<string | undefined> {
  const id = uuidv4();
  try {
    await prisma.ai_report_summaries.create({
      data: {
        id,
        user_id: userId,
        period,
        summary_text: narrative,
        report_json: reportJson,
      },
    });
    return id;
  } catch (err) {
    logger.warn({ err, userId }, '写入 ai_report_summaries 失败');
    return undefined;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('report narrative LLM timeout')), ms);
    promise.then(
      (v) => {
        clearTimeout(timer);
        resolve(v);
      },
      (e) => {
        clearTimeout(timer);
        reject(e);
      },
    );
  });
}

async function invokeLlmNarrative(
  userId: string,
  reportData: ConsumptionReportData,
): Promise<string> {
  const topCategoriesStr = reportData.topCategories
    .map((c) => `${c.name}: ¥${c.total} (${c.percentage}%)`)
    .join('、');
  const unreasonableStr =
    reportData.unreasonable.length > 0
      ? reportData.unreasonable.map((u) => u.description).join('；')
      : '无';

  const { model } = await createChatModelForUser(userId);
  if (!model) {
    return buildTemplateNarrative(reportData);
  }

  const chain = RunnableSequence.from([reportPrompt, model, new StringOutputParser()]);
  return withTimeout(
    chain.invoke({
      period: reportData.period,
      startDate: reportData.startDate,
      endDate: reportData.endDate,
      totalExpense: reportData.totalExpense,
      totalIncome: reportData.totalIncome,
      savingsRate: reportData.savingsRate,
      topCategories: topCategoriesStr || '无',
      unreasonable: unreasonableStr,
    }),
    NARRATIVE_LLM_TIMEOUT_MS,
  );
}

/**
 * 基于已聚合 report 数据生成 narrative（可选写入 summary）
 */
export async function narrateReport(
  userId: string,
  reportData: ConsumptionReportData,
  options?: { saveSummary?: boolean },
): Promise<{ narrative: string; summaryId?: string; usedFallback: boolean }> {
  let usedFallback = false;
  let narrative: string;

  try {
    const { model } = await createChatModelForUser(userId);
    if (!model) {
      narrative = buildTemplateNarrative(reportData);
      usedFallback = true;
    } else {
      narrative = await invokeLlmNarrative(userId, reportData);
    }
  } catch (err) {
    logger.warn({ err, userId }, 'reportAgent LLM 失败或超时，使用模板');
    narrative = buildTemplateNarrative(reportData);
    usedFallback = true;
  }

  const summaryId =
    options?.saveSummary !== false
      ? await saveReportSummary(userId, reportData.period, narrative, reportData)
      : undefined;

  return { narrative, summaryId, usedFallback };
}

/**
 * 生成消费报告（SQL 聚合 + LLM 解读）
 */
export async function runReportAgent(userId: string, period: string): Promise<ReportAgentResult> {
  const reportData = await buildConsumptionReportData(userId, period);
  const { narrative, summaryId, usedFallback } = await narrateReport(userId, reportData);
  return { narrative, summaryId, reportData, usedFallback };
}
