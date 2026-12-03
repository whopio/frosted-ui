import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ButtonGroup } from '../button-group';
import { IconToggle } from '../icon-toggle';
import { Toggle } from '../toggle';
import { ToggleGroup } from './toggle-group';

const isPressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed') === 'true';

describe('ToggleGroup', () => {
  it('renders a ButtonGroup-styled group with orientation', () => {
    render(
      <ToggleGroup aria-label="Alignment" orientation="vertical">
        <Toggle value="left">Left</Toggle>
      </ToggleGroup>,
    );
    const group = screen.getByRole('group', { name: 'Alignment' });
    expect(group.className).toContain('fui-ButtonGroup');
    expect(group.getAttribute('data-orientation')).toBe('vertical');
    expect(group.getAttribute('aria-orientation')).toBe('vertical');
  });

  it('presses one toggle at a time by default', () => {
    render(
      <ToggleGroup aria-label="Alignment" defaultValue={['left']}>
        <Toggle value="left">Left</Toggle>
        <Toggle value="center">Center</Toggle>
      </ToggleGroup>,
    );
    expect(isPressed('Left')).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Center' }));
    expect(isPressed('Left')).toBe(false);
    expect(isPressed('Center')).toBe(true);
  });

  it('presses several toggles with multiple', () => {
    const onValueChange = vi.fn();
    render(
      <ToggleGroup aria-label="Formatting" multiple onValueChange={onValueChange}>
        <IconToggle value="bold" aria-label="Bold">
          B
        </IconToggle>
        <IconToggle value="italic" aria-label="Italic">
          I
        </IconToggle>
      </ToggleGroup>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Bold' }));
    fireEvent.click(screen.getByRole('button', { name: 'Italic' }));
    expect(isPressed('Bold')).toBe(true);
    expect(isPressed('Italic')).toBe(true);
    expect(onValueChange).toHaveBeenLastCalledWith(['bold', 'italic'], expect.anything());
  });

  it('supports a controlled, typed value', () => {
    type Alignment = 'left' | 'center';
    const Controlled = () => {
      const [value, setValue] = React.useState<Alignment[]>(['left']);
      return (
        <ToggleGroup<Alignment> aria-label="Alignment" value={value} onValueChange={setValue}>
          <Toggle value="left">Left</Toggle>
          <Toggle value="center">Center</Toggle>
        </ToggleGroup>
      );
    };
    render(<Controlled />);
    fireEvent.click(screen.getByRole('button', { name: 'Center' }));
    expect(isPressed('Left')).toBe(false);
    expect(isPressed('Center')).toBe(true);
  });

  it('disables every toggle when the group is disabled', () => {
    render(
      <ToggleGroup aria-label="Alignment" disabled defaultValue={['left']}>
        <Toggle value="left">Left</Toggle>
        <Toggle value="center">Center</Toggle>
      </ToggleGroup>,
    );
    for (const name of ['Left', 'Center']) {
      expect(screen.getByRole('button', { name }).hasAttribute('data-disabled')).toBe(true);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Center' }));
    expect(isPressed('Left')).toBe(true);
  });

  it('moves focus between toggles with arrow keys', async () => {
    const user = userEvent.setup();
    render(
      <ToggleGroup aria-label="Alignment">
        <Toggle value="left">Left</Toggle>
        <Toggle value="center">Center</Toggle>
      </ToggleGroup>,
    );
    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Left' }));
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Center' }));
  });

  it('inherits ButtonGroup defaults and passes them to its toggles', () => {
    render(
      <ButtonGroup aria-label="Toolbar" size="1" variant="soft" color="danger">
        <ToggleGroup aria-label="Formatting" multiple>
          <IconToggle value="bold" aria-label="Bold">
            B
          </IconToggle>
        </ToggleGroup>
      </ButtonGroup>,
    );
    const toggle = screen.getByRole('button', { name: 'Bold' });
    expect(toggle.className).toContain('fui-r-size-1');
    expect(toggle.className).toContain('fui-variant-soft');
    expect(toggle.getAttribute('data-accent-color')).toBe('danger');
  });
});
