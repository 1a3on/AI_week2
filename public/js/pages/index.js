const { createApp, ref, computed, onMounted } = Vue;

createApp({
  setup() {
    const products = ref([]);
    const pagination = ref({ total: 0, page: 1, limit: 9, totalPages: 0 });
    const loading = ref(true);

    // 首頁主視覺的送禮場合；依商品名稱關鍵字對應，找不到商品的場合不顯示
    const occasions = [
      { label: '生日', keyword: '粉色玫瑰', note: '生日就該收到溫柔的粉色。' },
      { label: '告白、紀念日', keyword: '紅玫瑰', note: '重要的話，讓紅玫瑰先說。' },
      { label: '畢業、打氣', keyword: '向日葵', note: '送一束朝著陽光的祝福。' },
      { label: '開幕、喬遷', keyword: '百合', note: '體面大方，擺出來就好看。' },
      { label: '犒賞自己', keyword: '訂閱', note: '每個月，留一束花給自己。' },
    ];
    const picks = ref([]);
    const activePick = ref(0);
    const current = computed(function () {
      return picks.value[activePick.value] || null;
    });

    function largeImage(url) {
      if (!url) return 'https://images.unsplash.com/photo-1487530811176-3780de880c2d?w=900';
      return url.replace(/(images\.unsplash\.com\/.*[?&]w=)\d+/, '$1900');
    }

    async function loadProducts(page) {
      page = page || 1;
      loading.value = true;
      try {
        const res = await apiFetch('/api/products?page=' + page + '&limit=9');
        products.value = res.data.products.map(function (p) {
          p._adding = false;
          return p;
        });
        pagination.value = res.data.pagination;
        if (page === 1) {
          picks.value = occasions.map(function (o) {
            const product = products.value.find(function (p) { return p.name.includes(o.keyword); });
            return product ? { label: o.label, note: o.note, product: product } : null;
          }).filter(Boolean);
        }
      } catch (e) {
        products.value = [];
      } finally {
        loading.value = false;
      }
    }

    async function addToCart(product) {
      if (product._adding) return;
      product._adding = true;
      try {
        await apiFetch('/api/cart', {
          method: 'POST',
          body: JSON.stringify({ productId: product.id, quantity: 1 })
        });
        Notification.show('已加入購物車', 'success');
        // Update cart badge
        var badge = document.getElementById('cart-badge');
        if (badge) {
          var count = parseInt(badge.textContent || '0') + 1;
          badge.textContent = count;
          badge.style.display = 'flex';
        }
      } catch (e) {
        Notification.show('加入購物車失敗', 'error');
      } finally {
        product._adding = false;
      }
    }

    onMounted(function () {
      loadProducts(1);
    });

    return {
      products, pagination, loading, picks, activePick, current,
      largeImage, loadProducts, addToCart
    };
  }
}).mount('#app');
