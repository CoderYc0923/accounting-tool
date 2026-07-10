/**
 * create_backup Tool
 */
import { DynamicStructuredTool } from '@langchain/core/tools';
import { z } from 'zod';
import { createBackup } from '../../../services/backupService.js';
import { toolResult } from '../../types/actionResults.js';

export function createCreateBackupTool(userId: string) {
  return new DynamicStructuredTool({
    name: 'create_backup',
    description: '备份用户交易、自定义类目和 AI 学习规则到数据库。',
    schema: z.object({}),
    func: async () => {
      const result = await createBackup(userId);
      return toolResult({
        success: true,
        action: 'backup_created',
        data: result,
      });
    },
  });
}
