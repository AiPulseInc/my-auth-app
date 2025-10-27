// app/api/auth/types.ts
export type User = {
  id: string;
  name: string;
  email: string;
  password: string;
  salt: string;
};

// This will be our in-memory storage
export const users: User[] = [];

export type RegistrationData = {
  name: string;
  email: string;
  password: string;
};
