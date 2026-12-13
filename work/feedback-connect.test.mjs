import test from 'node:test';
import assert from 'node:assert/strict';
import {connect} from './feedback/connect.mjs';

test('a prepared game points only at the chosen feedback service, with no edits to player code',()=>{
  const page='<head><meta name="feedback-endpoint" content="/api/feedback"></head><script>play()</script>';
  const configured=connect(page,'https://studio.example');
  assert.equal(configured,'<head><meta name="feedback-endpoint" content="https://studio.example/api/feedback"></head><script>play()</script>');
  assert.throws(()=>connect(configured,'https://other.example'));
  for(const bad of ['http://studio.example','https://studio.example/?next=proxy','https://studio.example/extra','//studio.example']){
    assert.throws(()=>connect(page,bad));
  }
});
