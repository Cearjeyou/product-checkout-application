import { getDigits } from './cardNumber.ts';

export function formatInput(
  input: HTMLInputElement,
  format: (value: string) => string,
) {
  const caret = input.selectionStart ?? input.value.length;
  const isCaretAtEnd = caret === input.value.length;
  const digitsBeforeCaret = getDigits(input.value.slice(0, caret)).length;

  input.value = format(input.value);

  if (!isCaretAtEnd) {
    const position = findPosition(input.value, digitsBeforeCaret);
    input.setSelectionRange(position, position);
  }
}

function findPosition(value: string, digitCount: number) {
  let position = 0;

  while (getDigits(value.slice(0, position)).length < digitCount) {
    position += 1;
  }

  return position;
}
