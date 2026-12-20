from django.db import models
from django.contrib.auth.models import User
from django.utils.translation import gettext as _
# Create your models here.


INFO_TYPES = (
    ('home','home'),
    ('office','office'),
    ('work','work'),
)

class Profie(models.Model):
    user = models.OneToOneField(User,on_delete=models.CASCADE,related_name='user')
    image = models.ImageField(upload_to='profile',default='default/user.png')


class Contact_Numbers(models.Model):
    profile = models.ForeignKey(Profie,on_delete=models.CASCADE,related_name='user_contact_numbers')
    number_type = models.CharField(_('type'),choices=INFO_TYPES,max_length=12)
    number = models.CharField(max_length=15)

class Delivery_Address(models.Model):
    profile = models.ForeignKey(Profie,on_delete=models.CASCADE,related_name='user_delivery_address')
    Address_type = models.CharField(_('type'),choices=INFO_TYPES,max_length=12)
    Address = models.CharField(max_length=15)