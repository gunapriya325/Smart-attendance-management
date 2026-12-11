import { HttpInterceptorFn } from '@angular/common/http';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // AuthService stores the full user object under 'avc_user'
  // Extract the token from it
  let token: string | null = null;

  try {
    const raw = localStorage.getItem('avc_user');
    if (raw) {
      const user = JSON.parse(raw);
      token = user?.token ?? null;
    }
  } catch {
    token = null;
  }

  if (token) {
    const cloned = req.clone({
      setHeaders: {
        Authorization: `Bearer ${token}`
      }
    });
    return next(cloned);
  }

  return next(req);
};
