from django.db import models
from social_links_field.models import SocialLinksField
from django.utils.translation import gettext_lazy as _
# Create your models here.
class CompanyInfo(models.Model):
    name = models.CharField(_('Name'), max_length=255)
    support_email = models.EmailField(_('Support Email'))
    carrer_email = models.EmailField(_('Career Email'))
    logo = models.ImageField(_('Logo'), upload_to='company_logo/')
    primary_phone = models.CharField(_('Primary Phone'), max_length=25)
    secondary_phone = models.CharField(_('Secondary Phone'), max_length=25, blank=True, null=True)
    address = models.TextField(_('Address'))
    social_links = SocialLinksField()
    subtitle = models.CharField(_('Subtitle'), max_length=255, blank=True, null=True)

    def __str__(self):
        return self.name