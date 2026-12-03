import type { Meta, StoryObj } from '@storybook/react';

import { Bold16, Italic16, Strikethrough16, Underline16 } from '@frosted-ui/icons';
import React from 'react';
import { ButtonGroup, IconToggle, Text, iconTogglePropDefs } from '..';

const meta = {
  title: 'Controls/IconToggle',
  component: IconToggle,
  args: {
    disabled: false,
    'aria-label': 'Bold',
    children: <Bold16 />,
  },
  argTypes: {
    size: { control: 'inline-radio', options: iconTogglePropDefs.size.values },
    variant: { control: 'select', options: iconTogglePropDefs.variant.values },
    shape: { control: 'inline-radio', options: iconTogglePropDefs.shape.values },
    color: { control: 'select', options: iconTogglePropDefs.color.values },
    highContrast: { control: 'boolean' },
  },
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof IconToggle>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    size: iconTogglePropDefs.size.default,
    variant: iconTogglePropDefs.variant.default,
    color: iconTogglePropDefs.color.default,
  },
};

export const Variant: Story = {
  render: (args) => (
    <div
      style={{ display: 'grid', gridTemplateColumns: 'auto auto auto', alignItems: 'center', gap: 'var(--space-3)' }}
    >
      {iconTogglePropDefs.variant.values.map((variant) => (
        <React.Fragment key={variant}>
          <Text size="2" color="gray">
            {variant}
          </Text>
          <IconToggle {...args} variant={variant} />
          <IconToggle {...args} variant={variant} defaultPressed />
        </React.Fragment>
      ))}
    </div>
  ),
};

export const Size: Story = {
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
      {iconTogglePropDefs.size.values.map((size) => (
        <IconToggle {...args} key={size} size={size} />
      ))}
    </div>
  ),
};

export const Shape: Story = {
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
      {iconTogglePropDefs.shape.values.map((shape) => (
        <div key={shape} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <IconToggle {...args} shape={shape} />
          <IconToggle {...args} shape={shape} defaultPressed />
        </div>
      ))}
    </div>
  ),
};

export const Disabled: Story = {
  render: (args) => (
    <div
      style={{ display: 'grid', gridTemplateColumns: 'auto auto auto', alignItems: 'center', gap: 'var(--space-3)' }}
    >
      {iconTogglePropDefs.variant.values.map((variant) => (
        <React.Fragment key={variant}>
          <Text size="2" color="gray">
            {variant}
          </Text>
          <IconToggle {...args} variant={variant} disabled />
          <IconToggle {...args} variant={variant} disabled defaultPressed />
        </React.Fragment>
      ))}
    </div>
  ),
};

export const InButtonGroup: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-4)' }}>
      {iconTogglePropDefs.variant.values
        .filter((variant) => variant !== 'ghost')
        .map((variant) => (
          <ButtonGroup
            key={variant}
            variant={variant}
            size={args.size}
            color={args.color}
            highContrast={args.highContrast}
            aria-label="Text formatting"
          >
            <IconToggle aria-label="Bold" disabled={args.disabled} defaultPressed>
              <Bold16 />
            </IconToggle>
            <IconToggle aria-label="Italic" disabled={args.disabled}>
              <Italic16 />
            </IconToggle>
            <IconToggle aria-label="Underline" disabled={args.disabled} defaultPressed>
              <Underline16 />
            </IconToggle>
            <IconToggle aria-label="Strikethrough" disabled={args.disabled}>
              <Strikethrough16 />
            </IconToggle>
          </ButtonGroup>
        ))}
    </div>
  ),
};
