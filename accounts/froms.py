from django import forms
from django.core.files.uploadedfile import UploadedFile
from django.core.validators import MinLengthValidator, RegexValidator
from .models import Profie , Contact_Numbers , Delivery_Address
from django.contrib.auth.models import User
from django.contrib.auth.forms import UserCreationForm

class UserSginUp(UserCreationForm):
    email = forms.EmailField(required=True)

    class Meta:
        model = User
        fields = ['username','email','password1','password2']



class ResendCodeForm(forms.Form):
    email = forms.EmailField()

class UserInfoFrom(forms.ModelForm):
    email = forms.EmailField(
        required=True,
        widget=forms.EmailInput(attrs={'class': 'form-control'}),
    )

    class Meta:
        model = User
        fields = ['username', 'email']
        widgets = {
            'username': forms.TextInput(attrs={'class': 'form-control'}),
        }

    def clean_email(self):
        email = self.cleaned_data['email'].strip().lower()
        taken = User.objects.filter(email__iexact=email).exclude(pk=self.instance.pk)
        if taken.exists():
            raise forms.ValidationError('Another account already uses this email.')
        return email


MAX_IMAGE_MB = 2

class ProfileImageForm(forms.ModelForm):
    class Meta:
        model = Profie
        fields = ['image']
        widgets = {
            'image': forms.FileInput(attrs={'class': 'form-control', 'accept': 'image/*'}),
        }

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        # The image is optional when editing: leaving it empty keeps the old one.
        self.fields['image'].required = False

    def clean_image(self):
        image = self.cleaned_data.get('image')
        # Only check a newly uploaded file, not the picture already saved.
        if isinstance(image, UploadedFile) and image.size > MAX_IMAGE_MB * 1024 * 1024:
            raise forms.ValidationError(f'The image must be smaller than {MAX_IMAGE_MB} MB.')
        return image


phone_validator = RegexValidator(
    r'^\+?[0-9 \-]{7,20}$',
    'Enter a valid phone number (digits, spaces, dashes, optional leading +).',
)

class ContactNumbersFrom(forms.ModelForm):
    number = forms.CharField(
        max_length=20,
        validators=[phone_validator],
        widget=forms.TextInput(attrs={'class': 'form-control', 'placeholder': 'Enter your number'}),
    )

    class Meta:
        model = Contact_Numbers
        fields = ['number_type','number']
        widgets = {
            'number_type': forms.Select(attrs={'class': 'form-select'}),
        }

class DeliveryAddressFrom(forms.ModelForm):
    class Meta:
        model = Delivery_Address
        fields = ['Address_type','Address']
        widgets = {
            'Address_type': forms.Select(attrs={'class': 'form-select'}),
            'Address': forms.Textarea(attrs={'class': 'form-control', 'placeholder': 'Enter your address', 'rows': 3, 'maxlength': 255}),
        }


class CodeActiveForm(forms.Form):
    code = forms.CharField(max_length = 8)
