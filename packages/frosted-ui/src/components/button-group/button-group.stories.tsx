import type { Meta, StoryObj } from '@storybook/react';

import {
  ArrowLeft16,
  ArrowRight16,
  Bold16,
  ChevronDown16,
  Copy16,
  Italic16,
  Plus16,
  Trash16,
  Underline16,
} from '@frosted-ui/icons';
import React from 'react';
import {
  Button,
  ButtonGroup,
  buttonGroupRootPropDefs,
  buttonPropDefs,
  DropdownMenu,
  IconButton,
  Select,
  Text,
} from '..';

const meta = {
  title: 'Controls/ButtonGroup',
  component: ButtonGroup.Root,
  args: {
    orientation: buttonGroupRootPropDefs.orientation.default,
    size: '2',
    variant: 'surface',
  },
  argTypes: {
    orientation: { control: 'inline-radio', options: buttonGroupRootPropDefs.orientation.values },
    size: { control: 'inline-radio', options: buttonGroupRootPropDefs.size.values },
    variant: { control: 'select', options: buttonGroupRootPropDefs.variant.values },
    color: { control: 'select', options: buttonGroupRootPropDefs.color.values },
    highContrast: { control: 'boolean' },
  },
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
} satisfies Meta<typeof ButtonGroup.Root>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <ButtonGroup.Root aria-label="Message actions" {...args}>
      <Button>Archive</Button>
      <Button>Report</Button>
      <Button>Snooze</Button>
      <IconButton aria-label="More options">
        <ChevronDown16 />
      </IconButton>
    </ButtonGroup.Root>
  ),
};

export const Variants: Story = {
  render: (args) => (
    <div
      style={{ display: 'grid', gridTemplateColumns: 'auto auto auto', alignItems: 'center', gap: 'var(--space-4)' }}
    >
      {buttonPropDefs.variant.values.map((variant) => (
        <React.Fragment key={variant}>
          <Text size="2" color="gray">
            {variant}
          </Text>
          <ButtonGroup.Root aria-label="Message actions" {...args} variant={variant}>
            <Button>Archive</Button>
            <Button>Report</Button>
            <Button>Snooze</Button>
            <IconButton aria-label="More options">
              <ChevronDown16 />
            </IconButton>
          </ButtonGroup.Root>
          <ButtonGroup.Root aria-label="Message actions" {...args} variant={variant} highContrast>
            <Button>Archive</Button>
            <Button>Report</Button>
            <Button>Snooze</Button>
            <IconButton aria-label="More options">
              <ChevronDown16 />
            </IconButton>
          </ButtonGroup.Root>
        </React.Fragment>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-5)' }}>
      {buttonPropDefs.variant.values.map((variant) => (
        <div key={variant} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
          {buttonPropDefs.size.values.map((size) => (
            <ButtonGroup.Root key={size} aria-label="Pagination" {...args} variant={variant} size={size}>
              <Button>Previous</Button>
              <Button>Next</Button>
              <IconButton aria-label="Add">
                <Plus16 />
              </IconButton>
            </ButtonGroup.Root>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Colors: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      {(['accent', 'gray', 'danger', 'success'] as const).map((color) => (
        <div key={color} style={{ display: 'flex', gap: 'var(--space-4)' }}>
          {buttonPropDefs.variant.values.map((variant) => (
            <ButtonGroup.Root key={variant} aria-label="Save" {...args} variant={variant} color={color}>
              <Button>Save</Button>
              <IconButton aria-label="More save options">
                <ChevronDown16 />
              </IconButton>
            </ButtonGroup.Root>
          ))}
        </div>
      ))}
    </div>
  ),
};

export const Orientation: Story = {
  args: {
    orientation: 'vertical',
  },
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      {buttonPropDefs.variant.values.map((variant) => (
        <ButtonGroup.Root key={variant} aria-label="Text formatting" {...args} variant={variant}>
          <IconButton aria-label="Bold">
            <Bold16 />
          </IconButton>
          <IconButton aria-label="Italic">
            <Italic16 />
          </IconButton>
          <IconButton aria-label="Underline">
            <Underline16 />
          </IconButton>
        </ButtonGroup.Root>
      ))}
      {buttonPropDefs.variant.values.map((variant) => (
        <ButtonGroup.Root key={variant} aria-label="Position" {...args} variant={variant}>
          <Button>Top</Button>
          <Button>Middle</Button>
          <Button>Bottom</Button>
        </ButtonGroup.Root>
      ))}
    </div>
  ),
};

export const Nested: Story = {
  render: (args) => (
    <ButtonGroup.Root aria-label="Pagination" {...args}>
      <ButtonGroup.Root aria-label="Previous and next page">
        <IconButton aria-label="Previous">
          <ArrowLeft16 />
        </IconButton>
        <IconButton aria-label="Next">
          <ArrowRight16 />
        </IconButton>
      </ButtonGroup.Root>
      <ButtonGroup.Root aria-label="Pages">
        <Button>1</Button>
        <Button>2</Button>
        <Button>3</Button>
      </ButtonGroup.Root>
    </ButtonGroup.Root>
  ),
};

export const WithSeparator: Story = {
  args: {
    variant: 'soft',
    color: 'gray',
  },
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      {buttonPropDefs.variant.values.map((variant) => (
        <ButtonGroup.Root key={variant} aria-label="Clipboard" {...args} variant={variant}>
          <Button>Copy</Button>
          <ButtonGroup.Separator />
          <Button>Paste</Button>
        </ButtonGroup.Root>
      ))}
    </div>
  ),
};

export const SplitButton: Story = {
  render: (args) => (
    <div style={{ display: 'flex', gap: 'var(--space-4)' }}>
      {buttonPropDefs.variant.values.map((variant) => (
        <ButtonGroup.Root key={variant} aria-label="Follow" {...args} variant={variant}>
          <Button>Follow</Button>
          <DropdownMenu.Root>
            <DropdownMenu.Trigger>
              <IconButton aria-label="More follow options">
                <ChevronDown16 />
              </IconButton>
            </DropdownMenu.Trigger>
            <DropdownMenu.Content align="end">
              <DropdownMenu.Item>Mute conversation</DropdownMenu.Item>
              <DropdownMenu.Item>Mark as read</DropdownMenu.Item>
              <DropdownMenu.Separator />
              <DropdownMenu.Item color="danger">Block user</DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Root>
        </ButtonGroup.Root>
      ))}
    </div>
  ),
};

export const WithSelect: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      {buttonPropDefs.variant.values.map((variant) => (
        <ButtonGroup.Root key={variant} aria-label="Currency conversion" {...args} variant={variant}>
          <Select.Root defaultValue="usd" items={{ usd: 'USD', eur: 'EUR', gbp: 'GBP' }}>
            <Select.Trigger aria-label="Currency" placeholder="Currency" />
            <Select.Content>
              <Select.Item value="usd">USD</Select.Item>
              <Select.Item value="eur">EUR</Select.Item>
              <Select.Item value="gbp">GBP</Select.Item>
            </Select.Content>
          </Select.Root>
          <Button>Convert</Button>
          <IconButton aria-label="Copy">
            <Copy16 />
          </IconButton>
        </ButtonGroup.Root>
      ))}
    </div>
  ),
};

export const LabelledByText: Story = {
  render: (args) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
      <Text id="alignment-label" size="2" color="gray">
        Alignment
      </Text>
      <ButtonGroup.Root aria-labelledby="alignment-label" {...args}>
        <Button>Left</Button>
        <Button>Center</Button>
        <Button>Right</Button>
      </ButtonGroup.Root>
    </div>
  ),
};

export const States: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      {buttonPropDefs.variant.values.map((variant) => (
        <ButtonGroup.Root key={variant} aria-label="Button states" {...args} variant={variant}>
          <Button>Enabled</Button>
          <Button disabled>Disabled</Button>
          <Button loading>Loading</Button>
          <IconButton aria-label="Delete" color="danger">
            <Trash16 />
          </IconButton>
        </ButtonGroup.Root>
      ))}
    </div>
  ),
};

export const MixedVariants: Story = {
  render: (args) => (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 'var(--space-4)' }}>
      <ButtonGroup.Root aria-label="Post actions" {...args}>
        <Button variant="solid">Publish</Button>
        <Button variant="surface">Preview</Button>
        <Button variant="surface">Share</Button>
      </ButtonGroup.Root>
      <ButtonGroup.Root aria-label="Publish" {...args}>
        <Button variant="soft">Draft</Button>
        <Button variant="solid">Publish</Button>
        <IconButton variant="solid" aria-label="More publish options">
          <ChevronDown16 />
        </IconButton>
      </ButtonGroup.Root>
    </div>
  ),
};
