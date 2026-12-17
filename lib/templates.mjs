import {createHash} from 'node:crypto'
export {templates} from './template-labels.mjs'
export function declarationVersion(key,en,ms){return 'declaration-'+createHash('sha256').update(JSON.stringify([key,en,ms])).digest('hex')}
