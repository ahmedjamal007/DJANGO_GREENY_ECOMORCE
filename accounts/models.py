from django.db import models
from django.contrib.auth.models import User
from django.utils.translation import gettext as _
from django.dispatch import receiver
from django.db.models.signals import post_save
from django.utils import timezone
from datetime import timedelta
import secrets
from ultis.genertecode import generate_code



INFO_TYPES = (
    ('home','home'),
    ('office','office'),
    ('work','work'),
)

ACTIVATION_CODE_MINUTES = 10     
ACTIVATION_MAX_ATTEMPTS = 5       
ACTIVATION_RESEND_SECONDS = 60   


class Profie(models.Model):
    user = models.OneToOneField(User,on_delete=models.CASCADE,related_name='user')
    image = models.ImageField(upload_to='profile',default='default/user.png')
    code = models.CharField(max_length=8, default=generate_code())
    code_created_at = models.DateTimeField(default=timezone.now)
    code_used = models.BooleanField(default=False)
    failed_attempts = models.PositiveSmallIntegerField(default=0)


    def __str__(self):
        return self.user.username

    def new_code(self):
        self.code = generate_code()
        self.code_created_at = timezone.now()
        self.code_used = False
        self.failed_attempts = 0
        self.save(update_fields=['code', 'code_created_at', 'code_used', 'failed_attempts'])
        return self.code

    def code_expired(self):
        return timezone.now() > self.code_created_at + timedelta(minutes=ACTIVATION_CODE_MINUTES)

    def can_resend(self):
        return timezone.now() >= self.code_created_at + timedelta(seconds=ACTIVATION_RESEND_SECONDS)

    def check_code(self, code):
        if self.code_used or self.failed_attempts >= ACTIVATION_MAX_ATTEMPTS:
            return False, 'This code can no longer be used. Please request a new one.'
        if self.code_expired():
            return False, 'This code has expired. Please request a new one.'
        if not secrets.compare_digest(str(code).strip(), self.code):
            self.failed_attempts += 1
            self.save(update_fields=['failed_attempts'])
            left = ACTIVATION_MAX_ATTEMPTS - self.failed_attempts
            if left <= 0:
                return False, 'Too many wrong attempts. Please request a new code.'
            return False, f'Wrong code. {left} attempt(s) left.'
        self.code_used = True
        self.save(update_fields=['code_used'])
        return True, ''

@receiver(post_save,sender=User)
def create_profile(sender, created , instance, raw=False,  **kwargs):
    if created and not raw:
        Profie.objects.create(
            user = instance
        )



class Contact_Numbers(models.Model):
    profile = models.ForeignKey(Profie,on_delete=models.CASCADE,related_name='user_contact_numbers')
    number_type = models.CharField(_('type'),choices=INFO_TYPES,max_length=12)
    number = models.CharField(max_length=20)

    def __str__(self):
        return self.number

class Delivery_Address(models.Model):
    profile = models.ForeignKey(Profie,on_delete=models.CASCADE,related_name='user_delivery_address')
    Address_type = models.CharField(_('type'),choices=INFO_TYPES,max_length=12)
    Address = models.CharField(max_length=255)

    def __str__(self):
        return f'{self.Address_type}: {self.Address}'