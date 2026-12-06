import { loginSchema } from '../validators/auth.schemas';
import type { RegisterDTO } from '../interfaces/auth.interfaces';

export function validateSignupDetails(data: RegisterDTO, today = new Date()): string | null {
  if (data.acceptedTerms !== true) return 'Debes aceptar los términos y la política de privacidad.';
  if (typeof data.email !== 'string' || data.email.length > 254 ||
      /[\r\n]/.test(data.email) || !loginSchema.shape.email.safeParse(data.email.trim()).success) {
    return 'Introduce una dirección de correo válida.';
  }
  const required = [data.firstName, data.lastName, data.country, data.state, data.city];
  if (required.some(value => typeof value !== 'string' || !value.trim())) return 'Completa los datos de tu perfil.';
  const fields = [...required, data.secondName, data.secondLastName];
  if (fields.some(value => value != null && (typeof value !== 'string' || value.length > 160 ||
      /[<>\p{Cc}]/u.test(value)))) return 'Revisa los datos de tu perfil.';
  if (!['MALE', 'FEMALE', 'OTHER'].includes(data.gender)) return 'Selecciona un género válido.';

  const date = data.birthDate;
  const birth = new Date(date + 'T00:00:00Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(birth.getTime()) ||
      birth.toISOString().slice(0, 10) !== date || birth > today) {
    return 'Selecciona una fecha de nacimiento válida.';
  }
  const current = today.toISOString().slice(0, 10);
  const age = today.getUTCFullYear() - birth.getUTCFullYear() - Number(current.slice(5) < date.slice(5));
  if (age < 13) return 'La edad mínima para registrarse es de 13 años.';
  if (age < 18) return 'El registro de menores requiere consentimiento parental verificable.';
  return null;
}
