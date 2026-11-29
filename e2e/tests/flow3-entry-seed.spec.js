const { test, expect } = require('@playwright/test');

async function login(page, email, password) {
  await page.goto('/');
  await page.getByLabel('E-posta').fill(email);
  await page.getByLabel('Şifre').fill(password);
  await page.getByRole('button', { name: 'Giriş yap' }).click();
  await expect(page.getByRole('button', { name: 'Çıkış' })).toBeVisible();
}

test('seed provides current-week entries and parent can read them', async ({ browser }) => {
  const specialistContext = await browser.newContext();
  const specialistPage = await specialistContext.newPage();
  await login(specialistPage, 'specialist@example.com', 'Specialist123!');
  await specialistPage.getByRole('link', { name: 'Gözlem notları' }).click();
  await expect(specialistPage.getByRole('heading', { name: 'Gözlem notları' })).toBeVisible();
  await expect(specialistPage.getByText('Psikolog seansında duygu kartlarını doğru eşleştirdi.')).toBeVisible();
  await expect(specialistPage.getByText('Grup etkinliğinde sıra bekleme becerisinde ilerleme gözlendi.')).toBeVisible();
  await expect(specialistPage.getByText('Yeni yönergeleri iki hatırlatmayla tamamladı.')).toBeVisible();

  const parentContext = await browser.newContext();
  const parentPage = await parentContext.newPage();
  await login(parentPage, 'parent@example.com', 'Parent123!');
  await parentPage.getByRole('link', { name: 'Gözlem notları' }).click();
  await expect(parentPage.getByText('Psikolog seansında duygu kartlarını doğru eşleştirdi.')).toBeVisible();
  await expect(parentPage.getByLabel('Gözlem')).toHaveCount(0);
  await expect(parentPage.getByRole('button', { name: 'Düzenle' })).toHaveCount(0);

  const childContext = await browser.newContext();
  const childPage = await childContext.newPage();
  await login(childPage, 'child@example.com', 'Child123!');
  await expect(childPage.getByRole('link', { name: 'Gözlem notları' })).toHaveCount(0);
  await childPage.goto('/entries');
  await expect(childPage.getByRole('heading', { name: /Hoş geldin/ })).toBeVisible();

  await specialistContext.close();
  await parentContext.close();
  await childContext.close();
});
