export interface PaymentContract {
  readonly url: string;
  readonly token: string;
}

export interface PaymentContracts {
  readonly terms: PaymentContract;
  readonly personalData: PaymentContract;
}
