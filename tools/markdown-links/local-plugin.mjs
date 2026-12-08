import { spawnSync } from 'node:child_process';
import validateLinks from 'remark-validate-links';

export default function localValidateLinks(_options, fileSet) {
  const origin = spawnSync('git', ['config', '--get', 'remote.origin.url'], {
    encoding: 'utf8',
  });
  if (origin.error) throw origin.error;
  if (origin.status === 1 && !origin.stderr) {
    return validateLinks.call(this, { repository: false }, fileSet);
  }
  return validateLinks.call(this, undefined, fileSet);
}
