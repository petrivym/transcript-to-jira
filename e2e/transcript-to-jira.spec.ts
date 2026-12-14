import { expect, test } from '@playwright/test'

test.describe('Transcript to Jira End-to-End MVP Workflow', () => {
  test('Scenario 1: Paste transcript -> Parse -> Review -> Approve All -> Created on Jira', async ({
    page,
  }) => {
    await page.goto('/')

    await expect(
      page.getByRole('heading', { name: /1\. Meeting Transcript Input/i }),
    ).toBeVisible()

    // Enter transcript and parse
    const transcriptField = page.getByRole('textbox', { name: 'Transcript' })
    await transcriptField.fill(
      'Sarah (PM): First, users get logged out mid-checkout when OAuth2 token expires. Alex (Backend): I will implement OAuth2 login session refresh handler. Maya (Frontend): I will fix mobile layout overflow on ticket review cards.',
    )
    await expect(transcriptField).not.toHaveValue('')

    await page
      .getByRole('button', { name: /Parse transcript to tickets/i })
      .click()

    // Step 2: Review Parsed Tickets
    const health = await page.request.get('/api/health')
    const healthBody = (await health.json()) as { pricingEnabled?: boolean }
    if (healthBody.pricingEnabled === false) {
      await expect(page.getByTestId('parser-cost-panel')).toHaveCount(0)
    } else {
      await expect(page.getByTestId('parser-cost-panel')).toBeVisible()
      await expect(page.getByTestId('parser-cost-session-total')).toHaveText(/Session \$0\.00/)
      await expect(page.getByText(/Mock parser with a \$0\.00 Claude charge/i)).toBeVisible()
    }

    await expect(
      page.getByRole('heading', { name: /2\. Review Parsed Tickets/i }),
    ).toBeVisible()
    await expect(
      page.getByText('(Auto-Generated) Implement OAuth2 login session refresh handler'),
    ).toBeVisible()
    await expect(
      page.getByText('(Auto-Generated) Fix mobile layout overflow on ticket review cards'),
    ).toBeVisible()

    // Approve & Create in Jira
    await page
      .getByRole('button', { name: /Approve & Create 2 Ticket\(s\) in Jira/i })
      .click()

    // Step 3: Created on Jira Summary
    await expect(
      page.getByRole('heading', { name: /3\. Jira Board Creation Summary/i }),
    ).toBeVisible()
    await expect(page.getByText('KAN-101', { exact: true })).toBeVisible()
    await expect(page.getByText('KAN-102', { exact: true })).toBeVisible()
    await expect(
      page.getByRole('link', { name: /Open KAN-101 in Jira/i }),
    ).toHaveAttribute('href', /\/browse\/KAN-101$/)
  })

  test('Scenario 2: Attach document -> Parse -> Reject & Edit Transcript (preserves text) -> Discard & Start Fresh', async ({
    page,
  }) => {
    await page.goto('/')

    await expect(
      page.getByRole('heading', { name: /1\. Meeting Transcript Input/i }),
    ).toBeVisible()

    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles({
      name: 'sprint-planning.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        'Alex: Please implement OAuth2 session refresh and fix the mobile layout overflow.',
        'utf-8',
      ),
    })

    await expect(page.getByText('sprint-planning.txt')).toBeVisible()

    await page
      .getByRole('button', { name: /Parse transcript to tickets/i })
      .click()

    await expect(
      page.getByRole('heading', { name: /2\. Review Parsed Tickets/i }),
    ).toBeVisible()
    await expect(
      page.getByText(/Source file: sprint-planning\.txt/i),
    ).toBeVisible()

    // Click Reject & Edit Transcript -> returns to Step 1 with extracted text preserved
    await page
      .getByRole('button', { name: /Reject & Edit Transcript/i })
      .click()

    await expect(
      page.getByRole('heading', { name: /1\. Meeting Transcript Input/i }),
    ).toBeVisible()
    await expect(
      page.getByRole('textbox', { name: 'Transcript' }),
    ).toHaveValue(/Please implement OAuth2 session refresh/i)

    // Parse again and click Discard & Start Fresh -> clears everything
    await page
      .getByRole('button', { name: /Parse transcript to tickets/i })
      .click()
    await page.getByRole('button', { name: /Discard & Start Fresh/i }).click()

    await expect(
      page.getByRole('textbox', { name: 'Transcript' }),
    ).toHaveValue('')
  })

  test('Scenario 3: Displays error alert when API fails and recovers on retry', async ({
    page,
  }) => {
    let shouldFail = true
    await page.route('**/api/transcripts/parse', async (route) => {
      if (shouldFail) {
        shouldFail = false
        await route.fulfill({
          status: 502,
          contentType: 'application/json',
          body: JSON.stringify({
            error:
              'Transcript Parser Agent encountered a temporary upstream rate limit.',
          }),
        })
        return
      }
      await route.continue()
    })

    await page.goto('/')
    await expect(
      page.getByRole('heading', { name: /1\. Meeting Transcript Input/i }),
    ).toBeVisible()

    await page
      .getByRole('textbox', { name: 'Transcript' })
      .fill('Sarah: Let us implement OAuth2 refresh token rotation.')
    await page
      .getByRole('button', { name: /Parse transcript to tickets/i })
      .click()

    await expect(
      page.getByText(
        /Transcript Parser Agent encountered a temporary upstream rate limit/i,
      ),
    ).toBeVisible()

    // Retry succeeds
    await page
      .getByRole('button', { name: /Parse transcript to tickets/i })
      .click()
    await expect(
      page.getByRole('heading', { name: /2\. Review Parsed Tickets/i }),
    ).toBeVisible()
  })
})
