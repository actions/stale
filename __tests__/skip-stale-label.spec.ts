import {describe, expect, test} from '@jest/globals';
import {Issue} from '../src/classes/issue.js';
import {IIssuesProcessorOptions} from '../src/interfaces/issues-processor-options.js';
import {IssuesProcessorMock} from './classes/issues-processor-mock.js';
import {DefaultProcessorOptions} from './constants/default-processor-options.js';
import {generateIssue} from './functions/generate-issue.js';
import {alwaysFalseStateMock} from './classes/state-mock.js';

function buildProcessor(
  options: Partial<IIssuesProcessorOptions>
): IssuesProcessorMock {
  const opts: IIssuesProcessorOptions = {
    ...DefaultProcessorOptions,
    ...options
  };
  const issues: Issue[] = [
    generateIssue(opts, 1, 'An old issue', '2020-01-01T17:00:00Z'),
    generateIssue(
      opts,
      2,
      'An old pull request',
      '2020-01-01T17:00:00Z',
      '2020-01-01T17:00:00Z',
      false,
      true
    )
  ];

  return new IssuesProcessorMock(
    opts,
    alwaysFalseStateMock,
    async p => (p === 1 ? issues : []),
    async () => [],
    async () => new Date().toDateString()
  );
}

describe('skip-stale-label option', (): void => {
  test('should add the stale label when disabled', async (): Promise<void> => {
    expect.assertions(2);
    const processor = buildProcessor({daysBeforeClose: 0});

    await processor.processIssues(1);

    expect(processor.statistics?.addedIssuesLabelsCount).toStrictEqual(1);
    expect(processor.statistics?.addedPullRequestsLabelsCount).toStrictEqual(1);
  });

  test('should close the issues and PRs without adding the stale label when enabled', async (): Promise<void> => {
    expect.assertions(5);
    const processor = buildProcessor({
      daysBeforeClose: 0,
      skipStaleLabel: true
    });

    await processor.processIssues(1);

    expect(processor.staleIssues).toHaveLength(2);
    expect(processor.closedIssues).toHaveLength(2);
    expect(processor.statistics?.addedIssuesLabelsCount).toStrictEqual(0);
    expect(processor.statistics?.addedPullRequestsLabelsCount).toStrictEqual(0);
    expect(processor.statistics?.staleIssuesCount).toStrictEqual(1);
  });

  test('should fail when days-before-close is not 0', async (): Promise<void> => {
    expect.assertions(1);
    const processor = buildProcessor({
      daysBeforeClose: 7,
      skipStaleLabel: true
    });

    await expect(processor.processIssues(1)).rejects.toThrow(
      'The option "skip-stale-label" requires the days before close to be 0'
    );
  });

  test('should not fail when the issues and PRs can not be marked stale', async (): Promise<void> => {
    expect.assertions(1);
    const processor = buildProcessor({
      daysBeforeStale: -1,
      daysBeforeClose: 7,
      skipStaleLabel: true
    });

    await processor.processIssues(1);

    expect(processor.staleIssues).toHaveLength(0);
  });
});
