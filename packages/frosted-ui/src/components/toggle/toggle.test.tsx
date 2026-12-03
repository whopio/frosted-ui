import { fireEvent, render, screen } from '@testing-library/react';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ButtonGroup } from '../button-group';
import { IconToggle } from '../icon-toggle';
import { Toggle } from './toggle';

describe('Toggle', () => {
  it('toggles aria-pressed and data-pressed on click', () => {
    render(<Toggle>Bold</Toggle>);
    const toggle = screen.getByRole('button', { name: 'Bold' });
    expect(toggle.getAttribute('aria-pressed')).toBe('false');
    expect(toggle.hasAttribute('data-pressed')).toBe(false);

    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
    expect(toggle.hasAttribute('data-pressed')).toBe(true);
  });

  it('supports controlled pressed state', () => {
    const onPressedChange = vi.fn();
    render(
      <Toggle pressed onPressedChange={onPressedChange}>
        Bold
      </Toggle>,
    );
    const toggle = screen.getByRole('button', { name: 'Bold' });
    fireEvent.click(toggle);
    expect(onPressedChange).toHaveBeenCalledWith(false, expect.anything());
    expect(toggle.getAttribute('aria-pressed')).toBe('true');
  });

  it('does not toggle when disabled', () => {
    const onPressedChange = vi.fn();
    render(
      <Toggle disabled onPressedChange={onPressedChange}>
        Bold
      </Toggle>,
    );
    const toggle = screen.getByRole('button', { name: 'Bold' });
    fireEvent.click(toggle);
    expect(onPressedChange).not.toHaveBeenCalled();
    expect(toggle.hasAttribute('data-disabled')).toBe(true);
  });

  it('uses button styles and props', () => {
    render(
      <Toggle size="3" variant="soft" color="danger" highContrast>
        Bold
      </Toggle>,
    );
    const toggle = screen.getByRole('button', { name: 'Bold' });
    expect(toggle.className).toContain('fui-Button');
    expect(toggle.className).toContain('fui-Toggle');
    expect(toggle.className).toContain('fui-r-size-3');
    expect(toggle.className).toContain('fui-variant-soft');
    expect(toggle.className).toContain('fui-high-contrast');
    expect(toggle.getAttribute('data-accent-color')).toBe('danger');
  });

  it('picks up ButtonGroup defaults', () => {
    render(
      <ButtonGroup size="1" variant="soft" aria-label="Formatting">
        <IconToggle aria-label="Bold">B</IconToggle>
      </ButtonGroup>,
    );
    const toggle = screen.getByRole('button', { name: 'Bold' });
    expect(toggle.className).toContain('fui-IconButton');
    expect(toggle.className).not.toContain('fui-Button ');
    expect(toggle.className).toContain('fui-r-size-1');
    expect(toggle.className).toContain('fui-variant-soft');
  });
});
