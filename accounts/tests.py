from datetime import timedelta

from django.contrib.auth.models import User
from django.core import mail
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from .models import Profie, ACTIVATION_MAX_ATTEMPTS, ACTIVATION_CODE_MINUTES


class SignupActivationTests(TestCase):
    signup_data = {
        'username': 'sara',
        'email': 'Sara@Example.com',
        'password1': 'a-Strong-pass-123',
        'password2': 'a-Strong-pass-123',
    }

    def signup(self, **overrides):
        return self.client.post(reverse('accounts:signup'), {**self.signup_data, **overrides})

    def profile(self):
        return Profie.objects.get(user__username='sara')

    def activate(self, code):
        return self.client.post(reverse('accounts:activate', args=['sara']), {'code': code})

    def test_signup_creates_inactive_user_and_sends_code(self):
        response = self.signup()
        self.assertRedirects(response, reverse('accounts:activate', args=['sara']))
        user = User.objects.get(username='sara')
        self.assertFalse(user.is_active)
        self.assertEqual(user.email, 'sara@example.com')
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(self.profile().code, mail.outbox[0].body)

    def test_each_profile_gets_its_own_code(self):
        self.signup()
        self.signup(username='omar', email='omar@example.com')
        codes = set(Profie.objects.values_list('code', flat=True))
        self.assertEqual(len(codes), 2)

    def test_duplicate_email_is_rejected(self):
        self.signup()
        response = self.signup(username='other', email='SARA@example.com')
        self.assertEqual(response.status_code, 200)
        self.assertFalse(User.objects.filter(username='other').exists())
        self.assertContains(response, 'already exists')

    def test_inactive_user_cannot_log_in(self):
        self.signup()
        self.assertFalse(self.client.login(username='sara', password='a-Strong-pass-123'))

    def test_correct_code_activates_and_logs_in(self):
        self.signup()
        response = self.activate(self.profile().code)
        self.assertRedirects(response, reverse('accounts:profile'))
        self.assertTrue(User.objects.get(username='sara').is_active)
        self.assertTrue(self.profile().code_used)
        self.assertEqual(int(self.client.session['_auth_user_id']), User.objects.get(username='sara').pk)

    def test_wrong_code_does_not_activate(self):
        self.signup()
        response = self.activate('00000000' if self.profile().code != '00000000' else '11111111')
        self.assertContains(response, 'Wrong code')
        self.assertFalse(User.objects.get(username='sara').is_active)

    def test_code_is_burned_after_too_many_attempts(self):
        self.signup()
        real = self.profile().code
        wrong = '00000000' if real != '00000000' else '11111111'
        for _ in range(ACTIVATION_MAX_ATTEMPTS):
            self.activate(wrong)
        response = self.activate(real)  # even the right code no longer works
        self.assertContains(response, 'no longer be used')
        self.assertFalse(User.objects.get(username='sara').is_active)

    def test_expired_code_is_rejected(self):
        self.signup()
        profile = self.profile()
        profile.code_created_at = timezone.now() - timedelta(minutes=ACTIVATION_CODE_MINUTES + 1)
        profile.save()
        response = self.activate(profile.code)
        self.assertContains(response, 'expired')
        self.assertFalse(User.objects.get(username='sara').is_active)

    def test_resend_issues_new_code_and_resets_attempts(self):
        self.signup()
        profile = self.profile()
        profile.code_created_at = timezone.now() - timedelta(minutes=2)  # past the resend wait
        profile.failed_attempts = 3
        profile.save()
        old_code = profile.code
        self.client.post(reverse('accounts:resend-code', args=['sara']))
        profile.refresh_from_db()
        self.assertEqual(profile.failed_attempts, 0)
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn(profile.code, mail.outbox[1].body)
        if profile.code != old_code:  # 1 in 10^8 chance they match
            self.assertContains(self.activate(old_code), 'Wrong code')

    def test_resend_is_rate_limited(self):
        self.signup()
        self.client.post(reverse('accounts:resend-code', args=['sara']))
        self.assertEqual(len(mail.outbox), 1)  # only the signup email

    def test_activated_account_cannot_be_activated_again(self):
        self.signup()
        self.activate(self.profile().code)
        response = self.client.get(reverse('accounts:activate', args=['sara']))
        self.assertEqual(response.status_code, 404)

    def test_find_pending_account_by_email(self):
        self.signup()
        response = self.client.post(reverse('accounts:find-pending'), {'email': 'sara@example.com'})
        self.assertRedirects(response, reverse('accounts:activate', args=['sara']))
        response = self.client.post(reverse('accounts:find-pending'), {'email': 'nobody@example.com'})
        self.assertContains(response, 'No account waiting')


import io
import shutil
import tempfile

from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from PIL import Image

from .models import Contact_Numbers, Delivery_Address

TEMP_MEDIA = tempfile.mkdtemp()


def make_image(name='me.png'):
    buffer = io.BytesIO()
    Image.new('RGB', (10, 10), 'red').save(buffer, format='PNG')
    return SimpleUploadedFile(name, buffer.getvalue(), content_type='image/png')


@override_settings(MEDIA_ROOT=TEMP_MEDIA)
class ProfileTests(TestCase):
    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(TEMP_MEDIA, ignore_errors=True)

    def setUp(self):
        self.user = User.objects.create_user('sara', 'sara@example.com', 'a-Strong-pass-123')
        self.other = User.objects.create_user('omar', 'omar@example.com', 'a-Strong-pass-123')
        self.client.force_login(self.user)

    def profile(self, user=None):
        return Profie.objects.get(user=user or self.user)

    def test_profile_page_requires_login(self):
        self.client.logout()
        response = self.client.get(reverse('accounts:profile'))
        self.assertEqual(response.status_code, 302)

    def test_update_username_and_email(self):
        response = self.client.post(reverse('accounts:profile-update'),
                                    {'username': 'sara2', 'email': 'New@Example.com'})
        self.assertRedirects(response, reverse('accounts:profile'))
        self.user.refresh_from_db()
        self.assertEqual(self.user.username, 'sara2')
        self.assertEqual(self.user.email, 'new@example.com')

    def test_cannot_take_another_users_email_or_username(self):
        response = self.client.post(reverse('accounts:profile-update'),
                                    {'username': 'sara', 'email': 'OMAR@example.com'})
        self.assertContains(response, 'Another account already uses this email.')
        response = self.client.post(reverse('accounts:profile-update'),
                                    {'username': 'omar', 'email': 'sara@example.com'})
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.context['form'].errors.get('username'))
        self.user.refresh_from_db()
        self.assertEqual((self.user.username, self.user.email), ('sara', 'sara@example.com'))

    def test_update_profile_picture(self):
        response = self.client.post(reverse('accounts:profile-update'),
                                    {'username': 'sara', 'email': 'sara@example.com', 'image': make_image()})
        self.assertRedirects(response, reverse('accounts:profile'))
        self.assertTrue(self.profile().image.name.startswith('profile/'))

    def test_update_without_picture_keeps_the_old_one(self):
        old = self.profile().image.name
        self.client.post(reverse('accounts:profile-update'), {'username': 'sara', 'email': 'sara@example.com'})
        self.assertEqual(self.profile().image.name, old)

    def test_add_edit_delete_contact_number(self):
        self.client.post(reverse('accounts:contact-add'), {'number_type': 'home', 'number': '+20 100 123 4567'})
        contact = Contact_Numbers.objects.get(profile=self.profile())
        self.assertEqual(contact.number, '+20 100 123 4567')
        self.assertContains(self.client.get(reverse('accounts:profile')), '+20 100 123 4567')

        self.client.post(reverse('accounts:contact-edit', args=[contact.pk]), {'number_type': 'work', 'number': '0123456789'})
        contact.refresh_from_db()
        self.assertEqual((contact.number_type, contact.number), ('work', '0123456789'))

        self.client.post(reverse('accounts:contact-delete', args=[contact.pk]))
        self.assertFalse(Contact_Numbers.objects.filter(pk=contact.pk).exists())

    def test_invalid_contact_number_is_rejected(self):
        response = self.client.post(reverse('accounts:contact-add'), {'number_type': 'home', 'number': 'call me'})
        self.assertContains(response, 'Enter a valid phone number')
        self.assertEqual(response.context['open_modal'], 'contact-add')
        self.assertFalse(Contact_Numbers.objects.exists())

    def test_add_edit_delete_address(self):
        long_address = '12 Nile Street, Building 4, Apartment 9, Cairo'
        self.client.post(reverse('accounts:address-add'), {'Address_type': 'home', 'Address': long_address})
        address = Delivery_Address.objects.get(profile=self.profile())
        self.assertEqual(address.Address, long_address)

        self.client.post(reverse('accounts:address-edit', args=[address.pk]), {'Address_type': 'office', 'Address': 'New place'})
        address.refresh_from_db()
        self.assertEqual((address.Address_type, address.Address), ('office', 'New place'))

        self.client.post(reverse('accounts:address-delete', args=[address.pk]))
        self.assertFalse(Delivery_Address.objects.filter(pk=address.pk).exists())

    def test_cannot_touch_another_users_records(self):
        contact = Contact_Numbers.objects.create(profile=self.profile(self.other), number_type='home', number='0123456789')
        address = Delivery_Address.objects.create(profile=self.profile(self.other), Address_type='home', Address='x')
        self.assertEqual(self.client.post(reverse('accounts:contact-edit', args=[contact.pk]),
                                          {'number_type': 'work', 'number': '0000000'}).status_code, 404)
        self.assertEqual(self.client.post(reverse('accounts:contact-delete', args=[contact.pk])).status_code, 404)
        self.assertEqual(self.client.post(reverse('accounts:address-delete', args=[address.pk])).status_code, 404)
        self.assertTrue(Contact_Numbers.objects.filter(pk=contact.pk, number='0123456789').exists())
        self.assertTrue(Delivery_Address.objects.filter(pk=address.pk).exists())

    def test_changes_need_post(self):
        self.assertEqual(self.client.get(reverse('accounts:contact-add')).status_code, 405)
        self.assertEqual(self.client.get(reverse('accounts:profile-update')).status_code, 405)
