const dateInDays = (daysFromToday: number): string => (
  // en-CA da el formato AAAA-MM-DD; la fecha es la de Argentina aunque el servidor esté en UTC.
  new Date(Date.now() + daysFromToday * 86_400_000)
    .toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' })
);

const examples = [
  ['Ana Ejemplo', 'Calle Inventada 100', -38.7176, -62.2655, 2, 1, 0],
  ['Bruno Muestra', 'Pasaje Ficticio 250', -38.7112, -62.2721, 0, 2, 0],
  ['Carla Prueba', 'Avenida de Ejemplo 480', -38.7239, -62.2589, 4, 0, 0],
  ['Diego Modelo', 'Calle Imaginaria 35', -38.7065, -62.2583, 1, 1, 1],
  ['Elena Ficticia', 'Boulevard Muestra 910', -38.7281, -62.2742, 3, 2, 1],
  ['Fabián Demo', 'Calle Supuesta 77', -38.7153, -62.2498, 0, 4, 3],
] as const;

// Datos inventados: el modo demo nunca lee la base.
export const getDemoOrders = () => examples.map(
  ([clientName, address, latitude, longitude, quantityMembrillo, quantityBatata, days], index) => ({
    id: index + 1,
    clientName,
    clientPhone: '0000000000',
    address,
    latitude,
    longitude,
    quantityMembrillo,
    quantityBatata,
    deliveryDate: dateInDays(days),
    status: 'pendiente',
  }),
);
