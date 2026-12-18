import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ApiError } from '../../../../shared/api';
import { renderWithProviders } from '../../../../test/renderWithProviders';
import { AnalyzeErrorAlert } from './AnalyzeErrorAlert';

describe('AnalyzeErrorAlert', () => {
  it('renders an error with available partial usage', () => {
    const error = new ApiError(504, 'CLAUDE_TIMEOUT', 'Timed out', {
      usage: {
        model: 'claude-haiku-5-5',
        inputTokens: 30,
        uncachedInputTokens: 30,
        outputTokens: 5,
        cacheCreationInputTokens: 0,
        cacheReadInputTokens: 0,
        totalInputTokens: 30,
        totalTokens: 35,
      },
      cost: {
        amount: 0.00001,
        currency: 'USD',
        isEstimated: true,
        status: 'complete',
      },
      inputValidation: { status: 'uncertain', reason: 'Too little context' },
      modelInfo: {
        analysis: {
          modelId: 'claude-haiku-5-5',
          effort: 'medium',
          status: 'failed',
        },
      },
    });

    renderWithProviders(<AnalyzeErrorAlert error={error} />);

    expect(screen.getByText('Timed out')).toBeInTheDocument();
    expect(
      screen.getByText(/Input validation: uncertain \u2014 Too little context/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Meeting analysis:.*Failed/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/Claude Haiku 5\.5/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Tokens:/i)).toBeInTheDocument();
    expect(screen.getByText(/Estimated cost:/i)).toBeInTheDocument();
    expect(screen.getByText(/completed calls only/i)).toBeInTheDocument();
  });

  it('renders the invalid-input verdict and reason', () => {
    const error = new ApiError(
      422,
      'TRANSCRIPT_NOT_CONVERSATION',
      'The provided text does not appear to be a valid conversation.',
      {
        inputValidation: { status: 'invalid', reason: 'Keyboard noise' },
        modelInfo: {
          analysis: {
            modelId: 'claude-haiku-5-5',
            effort: 'medium',
            status: 'completed',
          },
        },
      },
    );

    renderWithProviders(<AnalyzeErrorAlert error={error} />);

    expect(
      screen.getByText(/valid conversation/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Input validation: invalid \u2014 Keyboard noise/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Pre-validation/i)).not.toBeInTheDocument();
  });

  it('renders an error when usage is unavailable', () => {
    const error = new ApiError(500, 'INTERNAL_ERROR', 'Something failed');

    renderWithProviders(<AnalyzeErrorAlert error={error} />);

    expect(screen.getByText('Something failed')).toBeInTheDocument();
    expect(screen.queryByText(/Estimated cost:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Tokens:/i)).not.toBeInTheDocument();
  });
});
