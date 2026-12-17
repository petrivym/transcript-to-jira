import { useId } from 'react'
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@eleks-ui/components'

interface ConfirmDialogProps {
  readonly open: boolean
  readonly onCancel: () => void
  readonly onConfirm: () => void
}

export function ReparseConfirmDialog({ open, onCancel, onConfirm }: ConfirmDialogProps) {
  const titleId = useId()
  const descriptionId = useId()

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      fullWidth
      maxWidth="sm"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <DialogTitle id={titleId}>Parse this transcript again?</DialogTitle>
      <DialogContent>
        <DialogContentText id={descriptionId}>
          Tickets from this run are already in Jira. A new parse will not change those issues.
          You will get a new ticket list to review, and this session&apos;s Jira summary will be
          replaced.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="contained" onClick={onConfirm}>
          Parse again
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export function DiscardRunDialog({ open, onCancel, onConfirm }: ConfirmDialogProps) {
  const titleId = useId()
  const descriptionId = useId()

  return (
    <Dialog
      open={open}
      onClose={onCancel}
      fullWidth
      maxWidth="sm"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
    >
      <DialogTitle id={titleId}>Discard this run?</DialogTitle>
      <DialogContent>
        <DialogContentText id={descriptionId}>
          This clears the transcript and removes the saved ticket review from this session. Jira
          issues that were already created are not deleted.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button variant="outlined" onClick={onCancel}>
          Cancel
        </Button>
        <Button variant="contained" color="error" onClick={onConfirm}>
          Discard run
        </Button>
      </DialogActions>
    </Dialog>
  )
}
