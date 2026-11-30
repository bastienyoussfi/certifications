# Let’s Get Certified project rules

## Loading states

Every page, asynchronously loaded image, and asynchronous action must have a skeleton for its pending state. Keep the indicator local to the content or control that is waiting. Reveal ready content immediately.

Use the final content's responsive layout for the skeleton. Reserve image dimensions and enough room for wrapped status and error messages. Entering or leaving a loading state must cause zero layout shift in either theme. Keep placeholders decorative and preserve accessible names, keyboard access, and native form behavior.

For changes to loading UI, use Playwright to hold a real request open. Compare element bounds and layout-shift entries before and after release at 320px and desktop widths in light and dark themes. Exercise failure and cancellation where the operation supports them.
