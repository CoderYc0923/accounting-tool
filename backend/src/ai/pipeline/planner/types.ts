/**
 * ExecutionPlan — 多意图规划类型
 */
import type { ExecutionResult, RoutedIntent } from '../../kernel/types.js';

export interface Segment {
  index: number;
  text: string;
  /** 是否由前段日期上下文补全 */
  inheritedTemporal?: boolean;
}

export type PlanStepStatus =
  | 'pending'
  | 'executed'
  | 'preview'
  | 'slot_fill'
  | 'skipped'
  | 'unrecognized';

export interface PlanStep {
  index: number;
  sourceText: string;
  intent: RoutedIntent;
  status: PlanStepStatus;
  outcome?: ExecutionResult;
}

export interface ExecutionPlan {
  mode: 'single' | 'multi';
  steps: PlanStep[];
  plannerSource: 'rule' | 'llm' | 'fallback' | 'single';
}
