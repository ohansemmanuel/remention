import numeral from 'numeral';

export const getReadableNumeralCount = (num: number) => {
  let formattedNumber: string;

  if (!num) {
    return '0';
  }

  if (num >= 1000) {
    formattedNumber = numeral(num).format('0.0a');
  } else {
    formattedNumber = numeral(num).format('0a');
  }

  return formattedNumber.replace('.0', '');
};
