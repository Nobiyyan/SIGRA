export function httpError(message, statusCode = 400) {
  const err = new Error(message);
  err.statusCode = statusCode;
  return err;
}

/**
 * Bungkus handler Express: hasil fn dikirim sebagai { status: 'ok', data }.
 * Error bisnis (httpError / validasi) dikirim apa adanya; error tak terduga tidak dibocorkan ke klien.
 */
export function handle(fn, okStatus = 200) {
  return async (req, res) => {
    try {
      res.status(okStatus).json({ status: 'ok', data: await fn(req) });
    } catch (err) {
      if (err.statusCode) {
        return res.status(err.statusCode).json({ status: 'error', message: err.message });
      }
      console.error('[SIGRA API]', err);
      const viewHilang = err.code === 'ER_NO_SUCH_TABLE' || /no such table: vw_/.test(err.message);
      res.status(500).json({
        status: 'error',
        message: viewHilang
          ? 'View database belum terpasang. Impor database/02_views.sql ke sigra_db terlebih dahulu.'
          : 'Terjadi kesalahan pada server.',
      });
    }
  };
}
