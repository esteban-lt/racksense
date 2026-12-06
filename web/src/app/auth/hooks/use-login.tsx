import { useMutation } from '@tanstack/react-query';
import { loginAction } from '../actions/login-action';

export const useLogin = () => {
  return useMutation({
    mutationFn: loginAction,
  });
}
