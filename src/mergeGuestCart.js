const db = require('./database');

/**
 * 把訪客（session）購物車併入使用者購物車。
 * 同一商品數量相加，上限為庫存，但不會低於使用者原有數量。
 */
const mergeGuestCart = db.transaction((sessionId, userId) => {
  const guestItems = db.prepare(
    `SELECT ci.id, ci.product_id, ci.quantity, p.stock
     FROM cart_items ci
     JOIN products p ON ci.product_id = p.id
     WHERE ci.session_id = ? AND ci.user_id IS NULL`
  ).all(sessionId);

  const findUserItem = db.prepare('SELECT id, quantity FROM cart_items WHERE user_id = ? AND product_id = ?');
  const setQuantity = db.prepare('UPDATE cart_items SET quantity = ? WHERE id = ?');
  const moveToUser = db.prepare('UPDATE cart_items SET user_id = ?, session_id = NULL WHERE id = ?');
  const remove = db.prepare('DELETE FROM cart_items WHERE id = ?');

  for (const item of guestItems) {
    const userItem = findUserItem.get(userId, item.product_id);
    if (!userItem) {
      moveToUser.run(userId, item.id);
      continue;
    }
    const merged = Math.max(userItem.quantity, Math.min(userItem.quantity + item.quantity, item.stock));
    setQuantity.run(merged, userItem.id);
    remove.run(item.id);
  }
});

module.exports = mergeGuestCart;
