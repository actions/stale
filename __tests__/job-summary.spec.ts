import {expect, jest, test} from '@jest/globals';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {context} from '@actions/github';
import {writeJobSummary} from '../src/functions/write-job-summary.js';
import {IssuesProcessorMock} from './classes/issues-processor-mock.js';
import {alwaysFalseStateMock} from './classes/state-mock.js';
import {DefaultProcessorOptions} from './constants/default-processor-options.js';
import {generateIssue} from './functions/generate-issue.js';

const oldDate = '2020-01-01T17:00:00Z';

test('the job summary reports only completed changes while preserving the action outputs', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'stale-summary-'));
  const summaryPath = join(directory, 'summary.md');
  jest.replaceProperty(process, 'env', {
    ...process.env,
    GITHUB_REPOSITORY: 'example/project',
    GITHUB_STEP_SUMMARY: summaryPath
  });
  jest.replaceProperty(context, 'serverUrl', 'https://example.test');
  try {
    await writeFile(summaryPath, '');
    const options = {
      ...DefaultProcessorOptions,
      debugOnly: false,
      deleteBranch: true,
      staleIssueMessage: '',
      closePrMessage: ''
    };
    const rejectedIssue = generateIssue(options, 1, 'Label fails', oldDate);
    const pullRequest = generateIssue(
      options,
      2,
      'Close and delete branch',
      oldDate,
      oldDate,
      false,
      true,
      ['Stale']
    );
    const processor = new IssuesProcessorMock(
      options,
      alwaysFalseStateMock,
      async page => (page === 1 ? [rejectedIssue, pullRequest] : []),
      async () => [],
      async () => oldDate,
      undefined,
      async () => ({
        number: 2,
        head: {ref: 'feature', repo: {full_name: 'example/project'}}
      })
    );
    jest
      .spyOn(processor.client.rest.issues, 'addLabels')
      .mockRejectedValue(new Error('Label request rejected'));
    jest
      .spyOn(processor.client.rest.issues, 'update')
      .mockImplementation(async () => ({}) as never);
    jest
      .spyOn(processor.client.rest.git, 'deleteRef')
      .mockImplementation(async () => ({}) as never);

    await processor.processIssues();
    await writeJobSummary(processor);

    const summary = await readFile(summaryPath, 'utf8');
    const link = '- [PR #2](https://example.test/example/project/pull/2)';
    expect(summary).toContain(`### Closed (1)\n\n${link}`);
    expect(summary).toContain(`### Branches deleted (1)\n\n${link}`);
    expect(summary).not.toContain('Issue #1');
    expect(processor.staleIssues).toEqual([rejectedIssue]);
    expect(processor.closedIssues).toEqual([pullRequest]);
  } finally {
    jest.restoreAllMocks();
    await rm(directory, {recursive: true, force: true});
  }
});

test('debug-only records planned changes without making mutation requests', async () => {
  const options = {...DefaultProcessorOptions, debugOnly: true};
  const issue = generateIssue(options, 1, 'Would become stale', oldDate);
  const processor = new IssuesProcessorMock(
    options,
    alwaysFalseStateMock,
    async page => (page === 1 ? [issue] : []),
    async () => [],
    async () => oldDate
  );
  const addLabels = jest.spyOn(processor.client.rest.issues, 'addLabels');
  const createComment = jest.spyOn(
    processor.client.rest.issues,
    'createComment'
  );
  await processor.processIssues();
  expect(processor.operationResults.markedStale).toEqual(new Set([issue]));
  expect(processor.operationResults.addedComments).toEqual(new Set([issue]));
  expect(addLabels).not.toHaveBeenCalled();
  expect(createComment).not.toHaveBeenCalled();
});
