import {readFileSync,writeFileSync} from 'node:fs';
import {digest} from './update-core.mjs';
const source=readFileSync('Code.gs','utf8');
const version=source.match(/const CLASS_RELEASE_ = '([0-9.]+)'/)[1];
const prior=JSON.parse(readFileSync('release.json','utf8'));
const sha256=await digest(source);
if(prior.sha256 && prior.sha256!==sha256 && version===prior.version) throw Error('請先更新 CLASS_RELEASE_');
const previous=[...new Set([...prior.previous,prior.sha256].filter(h=>h && h!==sha256))];
writeFileSync('release.json',JSON.stringify({version,sha256,previous},null,2)+'\n');
