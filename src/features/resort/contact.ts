import { Alert, Linking } from 'react-native';
import { useResource } from '@/lib/resource';
import { CONTACT, resort } from './store';

/** The resort's phone numbers, from its site when there is a copy and built in otherwise. */
export const useContact = () => useResource(resort.contact).data ?? CONTACT;

export function call(phone: string) {
  Linking.openURL(`tel:${phone.replace(/\D/g, '')}`).catch(() => Alert.alert('This device can’t make calls', phone));
}
