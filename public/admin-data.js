export function summarize(parcels) {
  return parcels.reduce((totals, parcel) => {
    if (parcel.status === 'WAITING') totals.waiting++;
    if (parcel.status === 'PICKED_UP') totals.collected++;
    return totals;
  }, { waiting: 0, collected: 0 });
}
export function newestFirst(parcels) {
  return [...parcels].sort((a, b) => new Date(b.received_at) - new Date(a.received_at) || b.id - a.id);
}
export function filterParcels(parcels, status, search) {
  const term = search.trim().toLocaleLowerCase('th');
  return parcels.filter(p => (!status || p.status === status) &&
    [p.tracking_number, p.courier, p.recipient_name, p.room_number_at_receipt]
      .some(value => String(value ?? '').toLocaleLowerCase('th').includes(term)));
}
