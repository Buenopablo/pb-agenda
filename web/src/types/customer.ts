export interface CreateCustomerInput {
  name: string;
  email: string;
  phone: string;
  street?: string;
  number?: string;
  complement?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
  zipCode?: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
}
