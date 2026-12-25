import logging

from django.conf import settings
from django.contrib import messages
from django.contrib.auth import login
from django.contrib.auth.decorators import login_required
from django.contrib.auth.models import User
from django.core.mail import send_mail
from django.db import transaction
from django.shortcuts import render, redirect, get_object_or_404
from django.template.loader import render_to_string
from django.views.decorators.http import require_POST

from settings.models import CompanyInfo
from .froms import (
    UserInfoFrom, ProfileImageForm, ContactNumbersFrom, DeliveryAddressFrom,
    UserSginUp, CodeActiveForm, ResendCodeForm,
)
from .models import Profie, Contact_Numbers, Delivery_Address, ACTIVATION_CODE_MINUTES, INFO_TYPES

logger = logging.getLogger(__name__)


def send_activation_email(user, code):
    company = CompanyInfo.objects.last()
    context = {
        "user": user,
        "code": code,
        "site_name": company.name if company else "Our store",
        "expiry_minutes": ACTIVATION_CODE_MINUTES,
    }
    try:
        send_mail(
            subject="Your activation code",
            message=render_to_string("accounts/emails/activation_email.txt", context),
            html_message=render_to_string("accounts/emails/activation_email.html", context),
            from_email=settings.EMAIL_HOST_USER,
            recipient_list=[user.email],
        )
    except Exception:
        logger.exception("Could not send activation email to user %s", user.pk)
        return False
    return True


def get_pending_profile(username):
    return get_object_or_404(Profie, user__username=username, user__is_active=False)


def signup(request):
    if request.user.is_authenticated:
        return redirect("accounts:profile")

    if request.method == "POST":
        form = UserSginUp(request.POST)
        if form.is_valid():
            user = form.save(commit=False)
            user.is_active = False          
            user.save()                     
            profile = Profie.objects.get(user=user)
            if send_activation_email(user, profile.code):
                messages.success(request, f"We sent an activation code to {user.email}.")
            else:
                messages.error(request, "Your account was created but we could not send the email. Use “resend code”.")
            return redirect("accounts:activate", username=user.username)
    else:
        form = UserSginUp()
    return render(request, "accounts/register.html", {"form": form})


def activate(request, username):
    profile = get_pending_profile(username)
    user = profile.user

    if request.method == "POST":
        form = CodeActiveForm(request.POST)
        if form.is_valid():
            ok, error = profile.check_code(form.cleaned_data["code"])
            if ok:
                user.is_active = True
                user.save(update_fields=["is_active"])
                login(request, user)
                messages.success(request, "Your account is activated. Welcome!")
                return redirect("accounts:profile")
            form.add_error("code", error)
    else:
        form = CodeActiveForm()

    return render(request, "accounts/activate.html", {
        "form": form,
        "email": user.email,
        "username": user.username,
    })


@require_POST
def resend_code(request, username):
    profile = get_pending_profile(username)
    if not profile.can_resend():
        messages.error(request, "Please wait a minute before asking for a new code.")
    elif send_activation_email(profile.user, profile.new_code()):
        messages.success(request, f"A new code was sent to {profile.user.email}.")
    else:
        messages.error(request, "We could not send the email. Please try again later.")
    return redirect("accounts:activate", username=username)


def find_pending_account(request):
    if request.method == "POST":
        form = ResendCodeForm(request.POST)
        if form.is_valid():
            user = User.objects.filter(
                email__iexact=form.cleaned_data["email"], is_active=False
            ).first()
            if user:
                return redirect("accounts:activate", username=user.username)
            form.add_error("email", "No account waiting for activation uses this email.")
    else:
        form = ResendCodeForm()
    return render(request, "accounts/find_pending_account.html", {"form": form})


# ---------------------------------------------------------------------------
# Profile page
# ---------------------------------------------------------------------------

def get_user_profile(user):
    profile, _ = Profie.objects.get_or_create(user=user)
    return profile


def render_profile(request, open_modal=None, **forms):
    """
    Render the profile page. Views that fail validation pass their bound form
    (form=, image_form=, contact_form=, address_form=) so its errors show, and
    open_modal names the modal to reopen so the user sees them.
    """
    profile = get_user_profile(request.user)
    context = {
        'user_info': profile,
        'user_numbers': profile.user_contact_numbers.all(),
        'user_adderss': profile.user_delivery_address.all(),
        'form': forms.get('form') or UserInfoFrom(instance=request.user),
        'image_form': forms.get('image_form') or ProfileImageForm(instance=profile),
        'contact_form': forms.get('contact_form') or ContactNumbersFrom(),
        'address_form': forms.get('address_form') or DeliveryAddressFrom(),
        'info_types': INFO_TYPES,
        'open_modal': open_modal,
    }
    return render(request, 'accounts/profile.html', context)


@login_required
def user_profile(request):
    return render_profile(request)


def form_errors_text(form):
    return ' '.join(error for errors in form.errors.values() for error in errors)


@login_required
@require_POST
def update_profile(request):
    """Change the username, the email and (optionally) the profile picture."""
    profile = get_user_profile(request.user)
    old_image = profile.image.name
    # Bind to a fresh copy of the user: a failed form changes its instance, and
    # request.user must keep the real values for the rest of the page.
    user_form = UserInfoFrom(request.POST, instance=User.objects.get(pk=request.user.pk))
    image_form = ProfileImageForm(request.POST, request.FILES, instance=profile)

    if not (user_form.is_valid() and image_form.is_valid()):
        return render_profile(request, open_modal='profile-edit', form=user_form, image_form=image_form)

    with transaction.atomic():
        user_form.save()
        if request.FILES.get('image'):
            image_form.save()

    new_image = profile.image.name
    default_image = Profie._meta.get_field('image').default
    if old_image and old_image != new_image and old_image != default_image:
        try:
            profile.image.storage.delete(old_image)
        except Exception:
            logger.exception("Could not delete old profile image %s", old_image)

    messages.success(request, "Your profile was updated.")
    return redirect('accounts:profile')


# ---------------------------------------------------------------------------
# Contact numbers and delivery addresses
# ---------------------------------------------------------------------------

def add_item(request, form_class, form_key, modal_id, label):
    form = form_class(request.POST)
    if not form.is_valid():
        return render_profile(request, open_modal=modal_id, **{form_key: form})
    item = form.save(commit=False)
    item.profile = get_user_profile(request.user)
    item.save()
    messages.success(request, f"New {label} added.")
    return redirect('accounts:profile')


def edit_item(request, model, pk, form_class, label):
    # Filtering on the owner means users can only touch their own records.
    item = get_object_or_404(model, pk=pk, profile__user=request.user)
    form = form_class(request.POST, instance=item)
    if form.is_valid():
        form.save()
        messages.success(request, f"Your {label} was updated.")
    else:
        messages.error(request, f"Could not update the {label}: {form_errors_text(form)}")
    return redirect('accounts:profile')


def delete_item(request, model, pk, label):
    item = get_object_or_404(model, pk=pk, profile__user=request.user)
    item.delete()
    messages.success(request, f"The {label} was removed.")
    return redirect('accounts:profile')


@login_required
@require_POST
def add_contact(request):
    return add_item(request, ContactNumbersFrom, 'contact_form', 'contact-add', 'contact number')


@login_required
@require_POST
def edit_contact(request, pk):
    return edit_item(request, Contact_Numbers, pk, ContactNumbersFrom, 'contact number')


@login_required
@require_POST
def delete_contact(request, pk):
    return delete_item(request, Contact_Numbers, pk, 'contact number')


@login_required
@require_POST
def add_address(request):
    return add_item(request, DeliveryAddressFrom, 'address_form', 'address-add', 'address')


@login_required
@require_POST
def edit_address(request, pk):
    return edit_item(request, Delivery_Address, pk, DeliveryAddressFrom, 'address')


@login_required
@require_POST
def delete_address(request, pk):
    return delete_item(request, Delivery_Address, pk, 'address')
