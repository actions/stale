import * as core from '@actions/core';
import {context} from '@actions/github';
import type {IssuesProcessor} from '../classes/issues-processor.js';

const maxLinksPerSection = 100;

export async function writeJobSummary({
  operationResults: results,
  options: {debugOnly}
}: Pick<IssuesProcessor, 'operationResults' | 'options'>): Promise<void> {
  if (!process.env.GITHUB_STEP_SUMMARY) {
    return;
  }

  const sections = [
    ['Marked stale', results.markedStale],
    ['Closed', results.closed],
    ['Additional labels added', results.addedLabels],
    ['Labels removed', results.removedLabels],
    ['Comments added', results.addedComments],
    ['Branches deleted', results.deletedBranches]
  ] as const;

  const lines = ['## Stale action results', ''];
  if (debugOnly) {
    lines.push(
      '**Dry run:** The actions below are planned. No changes were made.',
      ''
    );
  }
  const recordedSections = sections.filter(([, issues]) => issues.size > 0);
  if (recordedSections.length === 0) {
    lines.push(
      debugOnly ? 'No changes were planned.' : 'No changes were made.',
      ''
    );
  }

  try {
    const {owner, repo} = context.repo;
    const repoUrl = `${context.serverUrl}/${owner}/${repo}`;
    for (const [heading, issues] of recordedSections) {
      lines.push(`### ${heading} (${issues.size})`, '');
      for (const issue of [...issues].slice(0, maxLinksPerSection)) {
        const type = issue.isPullRequest ? 'PR' : 'Issue';
        const path = issue.isPullRequest ? 'pull' : 'issues';
        lines.push(
          `- [${type} #${issue.number}](${repoUrl}/${path}/${issue.number})`
        );
      }
      if (issues.size > maxLinksPerSection) {
        lines.push(
          '',
          `See the step log for the other ${issues.size - maxLinksPerSection} items.`
        );
      }
      lines.push('');
    }
    await core.summary.addRaw(lines.join('\n')).write();
  } catch {
    core.warning('Could not write the Stale job summary.');
  }
}
