import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { first, map, of, timeout } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { FeatureService } from '../services/feature.service';
import { ToastService } from '../services/toast.service';

// Admin luôn được vào; user thường cần flag bật — khai báo qua data: { feature: 'key' }
export const featureGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const features = inject(FeatureService);
  const toast = inject(ToastService);

  if (auth.isAdmin()) return true;

  const key = route.data['feature'] as string | undefined;
  if (!key) return true;

  const decide = (): boolean => {
    const ok = features.isFeatureEnabled(key);
    if (!ok) {
      toast.warning('Tính năng này hiện bị admin tắt');
      router.navigate(['/home']);
    }
    return ok;
  };

  if (features.getFlags().length > 0) return decide();

  // Flags chưa tải xong: chờ lần phát xạ đầu có dữ liệu (tối đa 3s, hết thời gian thì chặn)
  return features.flags$.pipe(
    first((flags) => flags.length > 0),
    timeout({ first: 3000, with: () => of(false) }),
    map(() => decide())
  );
};