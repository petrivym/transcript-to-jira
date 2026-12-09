import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { TRANSCRIPT_WORD_LIMIT } from '../../constants/transcript';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { MeetingWizard } from './MeetingWizard';

const getTranscriptField = () =>
  screen.getByPlaceholderText(/paste your meeting transcript here/i);

const getNextButton = () => screen.getByRole('button', { name: /^next$/i });

const getFileInput = () => {
  const upload = screen.getByTestId('FileUpload');
  const input = upload.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) {
    throw new Error('File input was not found');
  }
  return input;
};

describe('MeetingWizard', () => {
  it('keeps Next disabled until valid manual transcript is entered', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    expect(getNextButton()).toBeDisabled();

    await user.type(getTranscriptField(), 'Kickoff meeting notes');

    expect(screen.getByText(/3 \/ 300 words/i)).toBeInTheDocument();
    expect(getNextButton()).toBeEnabled();
  });

  it('shows inline validation when manual input exceeds 300 words', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    const oversized = Array.from(
      { length: TRANSCRIPT_WORD_LIMIT + 1 },
      (_, index) => `w${index}`,
    ).join(' ');

    await user.click(getTranscriptField());
    await user.paste(oversized);

    expect(screen.getByText(/maximum 300 words allowed/i)).toBeInTheDocument();
    expect(getNextButton()).toBeDisabled();
  });

  it('navigates to the Review outcomes placeholder and back', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    await user.type(getTranscriptField(), 'Action items from standup');
    await user.click(getNextButton());

    expect(screen.getByText(/coming soon/i)).toBeInTheDocument();
    expect(getNextButton()).toBeEnabled();

    await user.click(screen.getByRole('button', { name: /^back$/i }));

    expect(getTranscriptField()).toBeInTheDocument();
  });

  it('enables Next after a valid .txt upload and disables the textarea', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    const file = new File(['Meeting transcript content'], 'meeting.txt', {
      type: 'text/plain',
    });

    await user.upload(getFileInput(), file);

    expect(await screen.findByText('meeting.txt')).toBeInTheDocument();
    expect(getTranscriptField()).toBeDisabled();
    expect(getNextButton()).toBeEnabled();
  });

  it('shows an error toast for an empty uploaded file', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    const file = new File(['   '], 'empty.txt', {
      type: 'text/plain',
    });

    await user.upload(getFileInput(), file);

    expect(await screen.findByRole('alert')).toHaveTextContent(/empty/i);
    expect(getNextButton()).toBeDisabled();
  });

  it('restores manual input after removing an uploaded file', async () => {
    const user = userEvent.setup();
    renderWithProviders(<MeetingWizard />);

    await user.type(getTranscriptField(), 'Saved draft text');

    const file = new File(['Uploaded content'], 'notes.txt', {
      type: 'text/plain',
    });
    await user.upload(getFileInput(), file);

    expect(await screen.findByText('notes.txt')).toBeInTheDocument();
    expect(getTranscriptField()).toBeDisabled();

    const upload = screen.getByTestId('FileUpload');
    await user.click(within(upload).getByRole('button', { name: /delete/i }));

    await waitFor(() => {
      expect(getTranscriptField()).toBeEnabled();
    });
    expect(getTranscriptField()).toHaveValue('Saved draft text');
    expect(getNextButton()).toBeEnabled();
  });
});
