import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { OTPInput } from './OTPInput';

describe('OTPInput', () => {
  it('preserves a caller label and disables every box without accepting changes', async () => {
    const onChange = jest.fn();
    await render(
      <OTPInput
        value="123"
        onChange={onChange}
        accessibilityLabel="Receiver handover code"
        disabled
      />,
    );
    expect(screen.getByLabelText('Receiver handover code')).toHaveProp(
      'editable',
      false,
    );
    for (let digit = 2; digit <= 6; digit++)
      expect(
        screen.getByLabelText(`Receiver handover code digit ${digit} of 6`),
      ).toHaveProp('editable', false);
    await fireEvent.changeText(
      screen.getByLabelText('Receiver handover code'),
      '654321',
    );
    expect(onChange).not.toHaveBeenCalled();
  });
  it('labels each digit and sanitizes a pasted verification code', async () => {
    const onChange = jest.fn();
    await render(
      <OTPInput value="" onChange={onChange} label="Delivery code" />,
    );

    expect(screen.getAllByRole('text')).toHaveLength(1);
    const firstDigit = screen.getByLabelText('Delivery code digit 1 of 6');
    await fireEvent.changeText(firstDigit, '12x3456');
    expect(onChange).toHaveBeenCalledWith('123456');
    expect(screen.getByLabelText('Delivery code digit 6 of 6')).toBeTruthy();
  });

  it('shows a validation error beside the code input', async () => {
    await render(
      <OTPInput
        value="12"
        onChange={jest.fn()}
        error="Invalid verification code"
      />,
    );
    expect(screen.getByText('Invalid verification code')).toBeTruthy();
  });
});

it('allows six native characters for opted-in paste while preserving single-box defaults', async () => {
  const onChange = jest.fn();
  const view = await render(
    <OTPInput
      value=""
      onChange={onChange}
      accessibilityLabel="Buyer PIN"
      pasteEnabled
    />,
  );
  expect(screen.getByLabelText('Buyer PIN')).toHaveProp('maxLength', 6);
  await fireEvent.changeText(screen.getByLabelText('Buyer PIN'), '654321');
  expect(onChange).toHaveBeenCalledWith('654321');
  await view.rerender(
    <OTPInput value="" onChange={onChange} accessibilityLabel="Buyer PIN" />,
  );
  expect(screen.getByLabelText('Buyer PIN')).toHaveProp('maxLength', 1);
});
