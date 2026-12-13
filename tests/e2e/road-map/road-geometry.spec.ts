import { test, expect } from '@playwright/test';
import { roadMapHtml } from '../../../apps/driver/src/services/roadMapHtml';
for (const count of [4077, 20000, 50000])
  test(`renders ${count} preserved road coordinates on canvas`, async ({
    page,
  }, testInfo) => {
    const origin = {
      name: 'Synthetic pickup',
      addressLine: 'Gate',
      city: 'Bhiwandi',
      pincode: '',
      contactPerson: '',
      contactPhone: '',
      latitude: 19.302556,
      longitude: 73.058807,
    };
    const destination = {
      ...origin,
      city: 'Changodar',
      latitude: 22.940221,
      longitude: 72.456713,
    };
    const legCount = count === 50000 ? 5 : 1;
    const lines = Array.from({ length: legCount }, (_, leg) =>
      Array.from({ length: count / legCount }, (_, i) => {
        const t = (leg * (count / legCount) + i) / (count - 1);
        return [
          origin.longitude +
            (destination.longitude - origin.longitude) * t +
            0.03 * Math.sin(t * 8 * Math.PI),
          origin.latitude + (destination.latitude - origin.latitude) * t,
        ] as [number, number];
      }),
    );
    // Controlled tiles only: no request to the public OSM tile service.
    await page.route('https://tile.openstreetmap.org/**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'image/png',
        body: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jrS8AAAAASUVORK5CYII=',
          'base64',
        ),
      }),
    );
    const html = roadMapHtml(origin, destination, lines);
    const started = Date.now();
    await page.setContent(html);
    await expect(page.locator('canvas.leaflet-zoom-animated')).toBeVisible();
    expect(await page.locator('#failure').textContent()).toBe('');
    const rendered = await page.evaluate(() => {
      const w = window as unknown as {
        map: {
          eachLayer: (
            visit: (layer: { getLatLngs?: () => unknown[] }) => void,
          ) => void;
        };
      };
      const lengths: number[] = [];
      w.map.eachLayer((layer) => {
        if (layer.getLatLngs) lengths.push(layer.getLatLngs().length);
      });
      return lengths;
    });
    expect(rendered.reduce((n, x) => n + x, 0)).toBe(count);
    const result = {
      pointCount: count,
      legs: legCount,
      htmlBytes: Buffer.byteLength(html),
      renderMs: Date.now() - started,
    };
    console.log(JSON.stringify(result));
    await testInfo.attach('geometry-render-metrics', {
      body: JSON.stringify(result),
      contentType: 'application/json',
    });
  });
