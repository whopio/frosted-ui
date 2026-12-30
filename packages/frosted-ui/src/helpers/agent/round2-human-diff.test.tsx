import { cleanup, render } from '@testing-library/react';
import * as React from 'react';
import { afterEach, describe, expect, it } from 'vitest';

import { AgentProvider } from '../../agent';
import { Sheet } from '../../components/sheet';
import { Theme } from '../../theme';

afterEach(cleanup);

const modes = [
  { name: 'with AgentProvider', wrap: (ui: React.ReactNode) => <AgentProvider>{ui}</AgentProvider> },
  { name: 'without AgentProvider', wrap: (ui: React.ReactNode) => ui },
];

describe.each(modes)('round 2 human diff ($name)', ({ wrap }) => {
  it('Sheet.Trigger renders a childless trigger element once instead of nesting it in itself', () => {
    const { container } = render(
      wrap(
        <Theme>
          <Sheet.Root>
            <Sheet.Trigger>
              <button type="button" aria-label="Open sheet" />
            </Sheet.Trigger>
          </Sheet.Root>
        </Theme>,
      ),
    );

    const buttons = container.querySelectorAll('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]).toHaveAttribute('aria-label', 'Open sheet');
    expect(buttons[0]).toHaveAttribute('aria-haspopup', 'dialog');
  });
});
