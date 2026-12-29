import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useEffectEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import Button from '@/shared/components/Button.tsx';
import FormField from '@/shared/components/FormField.tsx';
import SelectField from '@/shared/components/SelectField.tsx';
import { withFormat } from '@/shared/formatInput.ts';
import { getDigits } from '@/shared/getDigits.ts';
import {
  DOCUMENT_TYPE_NAMES,
  DOCUMENT_TYPES,
  TAX_ID,
} from './customerDocument.ts';
import { deliverySchema, type Delivery } from './deliverySchema.ts';
import { citiesQuery, departmentsQuery } from './locationQueries.ts';
import LocationField from './LocationField.tsx';
import { formatPhone, PHONE_PREFIX } from './phone.ts';

interface DeliveryFormProps {
  delivery?: Delivery | null;
  onChange: (draft: Delivery) => void;
  onBack: () => void;
  onSubmit: (delivery: Delivery) => void;
}

const emptyDelivery: Delivery = {
  documentType: 'CC',
  documentNumber: '',
  verificationDigit: '',
  firstName: '',
  lastName: '',
  businessName: '',
  email: '',
  phone: '',
  departmentId: '',
  cityId: '',
  addressLine: '',
  additionalDetails: '',
};

function DeliveryForm({
  delivery,
  onChange,
  onBack,
  onSubmit,
}: DeliveryFormProps) {
  const {
    clearErrors,
    control,
    formState: { errors },
    handleSubmit,
    register,
    setValue,
    subscribe,
    trigger,
  } = useForm<Delivery>({
    resolver: zodResolver(deliverySchema),
    mode: 'onTouched',
    defaultValues: delivery ?? emptyDelivery,
  });
  const [documentType, departmentId, cityId] = useWatch({
    control,
    name: ['documentType', 'departmentId', 'cityId'],
  });
  const departments = useQuery(departmentsQuery);
  const cities = useQuery(citiesQuery(departmentId));
  const handleChange = useEffectEvent(onChange);

  useEffect(
    () =>
      subscribe({
        formState: { values: true },
        callback: ({ values }) => handleChange(values),
      }),
    [subscribe],
  );

  const isCompany = documentType === TAX_ID;

  return (
    <form
      noValidate
      onSubmit={(event) =>
        void handleSubmit((values) => onSubmit(values))(event)
      }
      className="grid gap-4"
    >
      <SelectField
        {...register('documentType', {
          onChange: () => clearErrors(['documentNumber', 'verificationDigit']),
        })}
        label="Tipo de documento"
        error={errors.documentType?.message}
      >
        {DOCUMENT_TYPES.map((type) => (
          <option key={type} value={type}>
            {DOCUMENT_TYPE_NAMES[type]}
          </option>
        ))}
      </SelectField>
      <div
        className={`grid items-start gap-4 ${isCompany ? 'grid-cols-[minmax(0,2fr)_minmax(0,1fr)]' : ''}`}
      >
        <FormField
          {...register('documentNumber', {
            onChange: () => {
              if (errors.verificationDigit) {
                void trigger('verificationDigit');
              }
            },
          })}
          label="Número de documento"
          error={errors.documentNumber?.message}
          autoComplete="off"
        />
        {isCompany && (
          <FormField
            {...withFormat(register('verificationDigit'), (value) =>
              getDigits(value).slice(0, 1),
            )}
            label="Dígito"
            aria-label="Dígito de verificación"
            error={errors.verificationDigit?.message}
            inputMode="numeric"
            autoComplete="off"
          />
        )}
      </div>
      {isCompany ? (
        <FormField
          {...register('businessName')}
          label="Razón social"
          error={errors.businessName?.message}
          autoComplete="organization"
        />
      ) : (
        <div className="grid grid-cols-2 items-start gap-4">
          <FormField
            {...register('firstName')}
            label="Nombres"
            error={errors.firstName?.message}
            autoComplete="given-name"
          />
          <FormField
            {...register('lastName')}
            label="Apellidos"
            error={errors.lastName?.message}
            autoComplete="family-name"
          />
        </div>
      )}
      <FormField
        {...register('email')}
        type="email"
        label="Correo"
        error={errors.email?.message}
        autoComplete="email"
      />
      <FormField
        {...withFormat(register('phone'), formatPhone)}
        type="tel"
        label="Teléfono"
        error={errors.phone?.message}
        autoComplete="tel-national"
        leadingText={PHONE_PREFIX}
      />
      <div className="grid items-start gap-4 min-[375px]:grid-cols-2">
        <LocationField
          {...register('departmentId', {
            onChange: () => {
              setValue('cityId', '');
              clearErrors('cityId');
            },
          })}
          value={departmentId}
          label="Departamento"
          error={errors.departmentId?.message}
          autoComplete="address-level1"
          query={departments}
          loadError="No pudimos cargar los departamentos."
        />
        <LocationField
          {...register('cityId')}
          value={cityId}
          label="Ciudad"
          error={errors.cityId?.message}
          autoComplete="address-level2"
          query={cities}
          loadError="No pudimos cargar las ciudades."
        />
      </div>
      <FormField
        {...register('addressLine')}
        label="Dirección"
        error={errors.addressLine?.message}
        autoComplete="street-address"
        placeholder="Calle 10 # 20-30"
      />
      <FormField
        {...register('additionalDetails')}
        label="Indicaciones (opcional)"
        error={errors.additionalDetails?.message}
        autoComplete="off"
        placeholder="Apartamento, torre o conjunto"
      />
      <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-4">
        <Button variant="secondary" onClick={onBack}>
          Atrás
        </Button>
        <Button type="submit">Ver resumen</Button>
      </div>
    </form>
  );
}

export default DeliveryForm;
