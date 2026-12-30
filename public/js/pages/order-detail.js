const { createApp, ref, onMounted } = Vue;

createApp({
  setup() {
    if (!Auth.requireAuth()) return {};

    const el = document.getElementById('app');
    const orderId = el.dataset.orderId;

    const order = ref(null);
    const loading = ref(true);
    const paying = ref(false);

    const statusMap = {
      pending: { label: '待付款', cls: 'bg-apricot/20 text-apricot' },
      paid: { label: '已付款', cls: 'bg-sage/20 text-sage' },
      failed: { label: '付款失敗', cls: 'bg-red-100 text-red-600' },
    };

    // 網址參數只代表「從綠界返回」，付款結果一律以訂單狀態為準
    const returned = el.dataset.paymentResult === 'return';

    async function syncPayment(showPending) {
      if (!order.value || paying.value) return;
      paying.value = true;
      try {
        const res = await apiFetch('/api/orders/' + order.value.id + '/payment/sync', { method: 'POST' });
        order.value = res.data;
        if (res.data.status === 'paid') {
          Notification.show('付款成功！感謝您的購買。', 'success');
        } else if (showPending) {
          Notification.show('尚未收到付款，若剛完成付款請稍後再查詢', 'info');
        }
      } catch (e) {
        Notification.show(e?.data?.message || '查詢付款結果失敗', 'error');
      } finally {
        paying.value = false;
      }
    }

    async function handleCheckout() {
      if (!order.value || paying.value) return;
      paying.value = true;
      try {
        const res = await apiFetch('/api/orders/' + order.value.id + '/checkout', { method: 'POST' });
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = res.data.action;
        Object.entries(res.data.params).forEach(function ([name, value]) {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = name;
          input.value = value;
          form.appendChild(input);
        });
        document.body.appendChild(form);
        form.submit();
      } catch (e) {
        Notification.show(e?.data?.message || '無法前往付款頁', 'error');
        paying.value = false;
      }
    }

    function handleSync() { syncPayment(true); }

    // 按瀏覽器上一頁回來時（bfcache），解除按鈕鎖定
    window.addEventListener('pageshow', function (event) {
      if (event.persisted) paying.value = false;
    });

    onMounted(async function () {
      try {
        const res = await apiFetch('/api/orders/' + orderId);
        order.value = res.data;
      } catch (e) {
        Notification.show('載入訂單失敗', 'error');
      } finally {
        loading.value = false;
      }
      if (returned && order.value && order.value.status === 'pending') await syncPayment(true);
    });

    return { order, loading, paying, returned, statusMap, handleCheckout, handleSync };
  }
}).mount('#app');
