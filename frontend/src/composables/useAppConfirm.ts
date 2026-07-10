import { reactive } from 'vue';

const CONFIRM_COLOR = '#36B37E';

export interface AppConfirmOptions {
  title: string;
  message: string;
  confirmButtonText?: string;
  cancelButtonText?: string;
}

export const confirmState = reactive({
  show: false,
  title: '',
  message: '',
  confirmButtonText: '确定',
  cancelButtonText: '取消',
  confirmButtonColor: CONFIRM_COLOR,
});

let pending: { resolve: () => void; reject: (err: Error) => void } | null = null;

/** 声明式 van-dialog 确认（由 AppConfirmDialog 渲染） */
export function appConfirm(options: AppConfirmOptions): Promise<void> {
  return new Promise((resolve, reject) => {
    confirmState.title = options.title;
    confirmState.message = options.message;
    confirmState.confirmButtonText = options.confirmButtonText ?? '确定';
    confirmState.cancelButtonText = options.cancelButtonText ?? '取消';
    confirmState.show = true;
    pending = { resolve, reject };
  });
}

export function onConfirmDialog() {
  confirmState.show = false;
  pending?.resolve();
  pending = null;
}

export function onCancelDialog() {
  confirmState.show = false;
  pending?.reject(new Error('cancelled'));
  pending = null;
}
