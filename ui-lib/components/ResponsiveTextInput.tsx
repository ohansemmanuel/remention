import React, { useEffect, useState } from 'react';
import AutosizeInput from 'react-input-autosize';

type ResponsiveTextInputProps = {
  name: string;
  value: string;
  inputStyle?: React.CSSProperties;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
};

export default function ResponsiveTextInput({
  value,
  onChange,
  inputStyle,
  name,
}: ResponsiveTextInputProps) {
  const [show, setShow] = useState(true);
  const [currentWidth, setCurrentWidth] = useState(0);

  useEffect(() => {
    /**
     * This is a workaround to cause the input to get resized
     * when the font size changes
     * AutosizeInput does not listen to style changes
     * So we need to force a re-render by toggling the visibility
     */
    setShow(false);
    setTimeout(() => {
      setShow(true);
    }, 0);
  }, [inputStyle?.fontSize, inputStyle?.fontWeight, inputStyle?.fontStyle]);

  return show ? (
    <AutosizeInput
      autoComplete="off"
      autoCorrect="off"
      autoCapitalize="off"
      spellCheck="false"
      name={name}
      value={value}
      onChange={onChange}
      inputStyle={{
        border: 0,
        backgroundColor: 'inherit',
        outline: 0,
        ...inputStyle,
      }}
      onAutosize={(width) => {
        if (typeof width === 'number') {
          setCurrentWidth(width);
        }
      }}
    />
  ) : (
    <div style={{ width: currentWidth }}>{value}</div>
  );
}
