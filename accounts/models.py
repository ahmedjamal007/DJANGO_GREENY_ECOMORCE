from django.db import models
from django.contrib.auth.models import User
from django.utils.translation import gettext as _
from django.dispatch import receiver
from django.db.models.signals import post_save
from ultis.genertecode import generate_code
# Create your models here.


INFO_TYPES = (
    ('home','home'),
    ('office','office'),
    ('work','work'),
)

class Profie(models.Model):
    user = models.OneToOneField(User,on_delete=models.CASCADE,related_name='user')
    image = models.ImageField(upload_to='profile',default='default/user.png')
    code = models.CharField(max_length=7,default=generate_code())
    code_used = models.BooleanField(default=False)
    active = models.BooleanField(default=False)

    def __str__(self):
        return self.user.username

@receiver(post_save,sender=User)
def create_profile(sender, created , instance, **kwargs):
    if created:
        Profie.objects.create(
            user = instance
        )



class Contact_Numbers(models.Model):
    profile = models.ForeignKey(Profie,on_delete=models.CASCADE,related_name='user_contact_numbers')
    number_type = models.CharField(_('type'),choices=INFO_TYPES,max_length=12)
    number = models.CharField(max_length=15)

    def __str__(self):
        return self.profile

class Delivery_Address(models.Model):
    profile = models.ForeignKey(Profie,on_delete=models.CASCADE,related_name='user_delivery_address')
    Address_type = models.CharField(_('type'),choices=INFO_TYPES,max_length=12)
    Address = models.CharField(max_length=15)

    def __str__(self):
        return self.profile