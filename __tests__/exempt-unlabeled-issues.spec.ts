import {IssuesProcessorMock} from './classes/issues-processor-mock';
import {alwaysFalseStateMock} from './classes/state-mock';
import {DefaultProcessorOptions} from './constants/default-processor-options';
import {generateIssue} from './functions/generate-issue';

describe('exempt-unlabeled-issues option', () => {
  test.each([
    [true, [2, 3]],
    [false, [1, 2, 3]]
  ])(
    'when enabled is %s, marks only issues and PRs %j stale',
    async (enabled, expected) => {
      const options = {
        ...DefaultProcessorOptions,
        exemptUnlabeledIssues: enabled,
        exemptIssueLabels: 'keep-open'
      };
      const updated = '2020-01-01T00:00:00Z';
      const issues = [
        generateIssue(options, 1, 'Unlabeled issue', updated),
        generateIssue(
          options,
          2,
          'Triaged issue',
          updated,
          updated,
          false,
          false,
          ['triaged']
        ),
        generateIssue(
          options,
          3,
          'Unlabeled pull request',
          updated,
          updated,
          false,
          true
        ),
        generateIssue(
          options,
          4,
          'Exempt issue',
          updated,
          updated,
          false,
          false,
          ['keep-open']
        )
      ];
      const processor = new IssuesProcessorMock(
        options,
        alwaysFalseStateMock,
        async page => (page === 1 ? issues : []),
        async () => [],
        async () => new Date().toDateString()
      );

      await processor.processIssues(1);

      expect(processor.staleIssues.map(issue => issue.number)).toEqual(
        expected
      );
    }
  );
});
