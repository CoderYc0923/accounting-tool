/**
 * phraseExtractor 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { extractLearnablePhrase } from './phraseExtractor.js';

describe('extractLearnablePhrase', () => {
  it('剥离金额日期动词，保留肯德基', () => {
    assert.equal(extractLearnablePhrase('今天吃肯德基花了100'), '肯德基');
  });

  it('沙县小吃', () => {
    assert.equal(extractLearnablePhrase('沙县小吃25'), '沙县小吃');
  });

  it('停用词返回 null', () => {
    assert.equal(extractLearnablePhrase('花了'), null);
  });
});
