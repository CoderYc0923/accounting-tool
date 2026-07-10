import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createCreateFamilyTool } from './createFamily.js';

describe('createCreateFamilyTool', () => {
  it('缺 name 返回 missing 且不写库', async () => {
    const tool = createCreateFamilyTool('00000000-0000-4000-8000-000000000001');
    const raw = await tool.invoke({});
    const result = JSON.parse(raw) as {
      success: boolean;
      missing?: string[];
      action: string;
    };
    assert.equal(result.success, false);
    assert.equal(result.action, 'family_created');
    assert.deepEqual(result.missing, ['name']);
  });

  it('空字符串 name 返回 missing', async () => {
    const tool = createCreateFamilyTool('00000000-0000-4000-8000-000000000001');
    const raw = await tool.invoke({ name: '   ' });
    const result = JSON.parse(raw) as { success: boolean; missing?: string[] };
    assert.equal(result.success, false);
    assert.deepEqual(result.missing, ['name']);
  });
});
