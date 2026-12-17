import type { ComponentProps } from 'react';
import { Chip } from '@eleks-ui/components';
import BookmarkBorderOutlinedIcon from '@mui/icons-material/BookmarkBorderOutlined';
import BugReportOutlinedIcon from '@mui/icons-material/BugReportOutlined';
import TaskAltOutlinedIcon from '@mui/icons-material/TaskAltOutlined';
import type { SelectableIssueTypeName } from '../../helpers/validateJiraCreationReadiness';

const BADGE_COLOR: Record<
  SelectableIssueTypeName,
  ComponentProps<typeof Chip>['color']
> = {
  Task: 'primary',
  Bug: 'error',
  Story: 'success',
};

/** Icon for a Jira issue type: bug, task check, or story bookmark. */
export const IssueTypeIcon = ({ type }: { type: SelectableIssueTypeName }) => {
  if (type === 'Bug') {
    return <BugReportOutlinedIcon />;
  }
  if (type === 'Story') {
    return <BookmarkBorderOutlinedIcon />;
  }
  return <TaskAltOutlinedIcon />;
};

interface IssueTypeBadgeProps {
  type: SelectableIssueTypeName;
  sx?: ComponentProps<typeof Chip>['sx'];
}

/** Outlined Task / Bug / Story badge shared by the Review and Export steps. */
export const IssueTypeBadge = ({ type, sx }: IssueTypeBadgeProps) => (
  <Chip
    icon={<IssueTypeIcon type={type} />}
    label={type}
    color={BADGE_COLOR[type]}
    variant="outlined"
    size="small"
    aria-label={`Issue type: ${type}`}
    sx={sx}
  />
);
