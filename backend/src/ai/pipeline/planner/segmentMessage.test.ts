/**
 * segmentMessage 单元测试
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { applyTemporalInheritance, segmentMessage } from './segmentMessage.js';

describe('segmentMessage', () => {
  it('逗号分隔两笔记账', () => {
    const segs = segmentMessage('今天中午花了7元吃饭，下午喝了杯咖啡花了6块');
    assert.equal(segs.length, 2);
    assert.match(segs[0].text, /7元|吃饭/);
    assert.match(segs[1].text, /下午/);
    assert.equal(segs[1].inheritedTemporal, true);
    assert.match(segs[1].text, /^今天/);
  });

  it('单段不强行切分', () => {
    const segs = segmentMessage('今天奶茶7元');
    assert.equal(segs.length, 1);
    assert.equal(segs[0].text, '今天奶茶7元');
  });

  it('连接词弱切分', () => {
    const segs = segmentMessage('午饭35元，然后买了咖啡6块');
    assert.ok(segs.length >= 2);
    assert.ok(!segs[1].text.startsWith('然后'));
  });

  it('双日期合并句：昨天和今天都喝了下午茶都花了30', () => {
    const segs = segmentMessage('昨天和今天都喝了下午茶都花了30');
    assert.equal(segs.length, 2);
    assert.match(segs[0].text, /^昨天/);
    assert.match(segs[1].text, /^今天/);
    assert.match(segs[0].text, /下午茶/);
    assert.match(segs[1].text, /下午茶/);
    assert.match(segs[0].text, /花了30/);
    assert.match(segs[1].text, /花了30/);
  });

  it('双日期各花了：昨天和今天下午茶各花了30', () => {
    const segs = segmentMessage('昨天和今天下午茶各花了30');
    assert.equal(segs.length, 2);
    assert.match(segs[0].text, /^昨天下午茶花了30/);
    assert.match(segs[1].text, /^今天下午茶花了30/);
  });
});

describe('applyTemporalInheritance', () => {
  it('第二段继承今天', () => {
    const segs = applyTemporalInheritance(['今天中午吃饭7元', '下午咖啡6块']);
    assert.equal(segs[1].text, '今天下午咖啡6块');
    assert.equal(segs[1].inheritedTemporal, true);
  });
});
