import { createFormContext } from '@mantine/form';

import { PasteTextFormValues, AddLinkFormValues, EditCustomToneFormValues } from './types';

export const [PasteTextFormProvider, usePasteTextFormContext, usePasteTextForm] =
  createFormContext<PasteTextFormValues>();

export const [AddLinkFormProvider, useAddLinkFormContext, useAddLinkForm] =
  createFormContext<AddLinkFormValues>();

export const [EditCustomToneFormProvider, useEditCustomToneFormContext, useEditCustomToneForm] =
  createFormContext<EditCustomToneFormValues>();
