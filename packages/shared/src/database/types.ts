export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          actor_aal: string | null
          actor_id: string | null
          db_role: string
          id: number
          new_values: Json | null
          occurred_at: string
          old_values: Json | null
          record_id: string
          table_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_aal?: string | null
          actor_id?: string | null
          db_role?: string
          id?: never
          new_values?: Json | null
          occurred_at?: string
          old_values?: Json | null
          record_id: string
          table_name: string
        }
        Update: {
          action?: string
          actor_aal?: string | null
          actor_id?: string | null
          db_role?: string
          id?: never
          new_values?: Json | null
          occurred_at?: string
          old_values?: Json | null
          record_id?: string
          table_name?: string
        }
        Relationships: []
      }
      consents: {
        Row: {
          granted_at: string
          id: string
          locale: Database['public']['Enums']['locale_code']
          purpose: Database['public']['Enums']['consent_purpose']
          text_version: string
          user_id: string
          withdrawn_at: string | null
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          id?: string
          locale: Database['public']['Enums']['locale_code']
          purpose: Database['public']['Enums']['consent_purpose']
          text_version: string
          user_id: string
          withdrawn_at?: string | null
        }
        Update: {
          granted_at?: string
          id?: string
          locale?: Database['public']['Enums']['locale_code']
          purpose?: Database['public']['Enums']['consent_purpose']
          text_version?: string
          user_id?: string
          withdrawn_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'consents_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      document_access_log: {
        Row: {
          accessed_at: string
          accessed_by: string
          document_id: string
          id: number
          owner_id: string
        }
        ComputedFields: never
        Insert: {
          accessed_at?: string
          accessed_by: string
          document_id: string
          id?: never
          owner_id: string
        }
        Update: {
          accessed_at?: string
          accessed_by?: string
          document_id?: string
          id?: never
          owner_id?: string
        }
        Relationships: []
      }
      member_documents: {
        Row: {
          application_id: string | null
          created_at: string
          id: string
          kind: Database['public']['Enums']['document_kind']
          mime_type: string
          owner_id: string
          review_note: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          sha256: string
          size_bytes: number
          status: Database['public']['Enums']['document_status']
          storage_path: string
          updated_at: string
          uploaded_at: string | null
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          created_at?: string
          id?: string
          kind: Database['public']['Enums']['document_kind']
          mime_type: string
          owner_id: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sha256: string
          size_bytes: number
          status?: Database['public']['Enums']['document_status']
          storage_path: string
          updated_at?: string
          uploaded_at?: string | null
        }
        Update: {
          application_id?: string | null
          created_at?: string
          id?: string
          kind?: Database['public']['Enums']['document_kind']
          mime_type?: string
          owner_id?: string
          review_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          sha256?: string
          size_bytes?: number
          status?: Database['public']['Enums']['document_status']
          storage_path?: string
          updated_at?: string
          uploaded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'member_documents_application_id_owner_id_fkey'
            columns: ['application_id', 'owner_id']
            isOneToOne: false
            referencedRelation: 'membership_applications'
            referencedColumns: ['id', 'applicant_id']
          },
          {
            foreignKeyName: 'member_documents_owner_id_fkey'
            columns: ['owner_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'member_documents_reviewed_by_fkey'
            columns: ['reviewed_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      members: {
        Row: {
          address_line: string | null
          created_at: string
          date_of_birth: string | null
          district: string | null
          full_name: string
          id: string
          member_no: string
          occupation: string | null
          pin_code: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          created_at?: string
          date_of_birth?: string | null
          district?: string | null
          full_name: string
          id?: string
          member_no: string
          occupation?: string | null
          pin_code?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          address_line?: string | null
          created_at?: string
          date_of_birth?: string | null
          district?: string | null
          full_name?: string
          id?: string
          member_no?: string
          occupation?: string | null
          pin_code?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'members_user_id_fkey'
            columns: ['user_id']
            isOneToOne: true
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      membership_applications: {
        Row: {
          address_line: string | null
          applicant_id: string
          created_at: string
          date_of_birth: string | null
          decision_reason: string | null
          district: string | null
          email: string | null
          full_name: string
          id: string
          member_id: string | null
          mobile_number: string | null
          occupation: string | null
          pin_code: string | null
          reference: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          status: Database['public']['Enums']['application_status']
          submitted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_line?: string | null
          applicant_id: string
          created_at?: string
          date_of_birth?: string | null
          decision_reason?: string | null
          district?: string | null
          email?: string | null
          full_name: string
          id?: string
          member_id?: string | null
          mobile_number?: string | null
          occupation?: string | null
          pin_code?: string | null
          reference?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database['public']['Enums']['application_status']
          submitted_at?: string | null
          updated_at?: string
        }
        Update: {
          address_line?: string | null
          applicant_id?: string
          created_at?: string
          date_of_birth?: string | null
          decision_reason?: string | null
          district?: string | null
          email?: string | null
          full_name?: string
          id?: string
          member_id?: string | null
          mobile_number?: string | null
          occupation?: string | null
          pin_code?: string | null
          reference?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          status?: Database['public']['Enums']['application_status']
          submitted_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'membership_applications_applicant_id_fkey'
            columns: ['applicant_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'membership_applications_member_id_applicant_id_fkey'
            columns: ['member_id', 'applicant_id']
            isOneToOne: false
            referencedRelation: 'members'
            referencedColumns: ['id', 'user_id']
          },
          {
            foreignKeyName: 'membership_applications_reviewed_by_fkey'
            columns: ['reviewed_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      membership_events: {
        Row: {
          actor_id: string
          application_id: string | null
          event: string
          from_status: string
          id: number
          membership_id: string | null
          occurred_at: string
          reason: string | null
          to_status: string
        }
        ComputedFields: never
        Insert: {
          actor_id: string
          application_id?: string | null
          event: string
          from_status: string
          id?: never
          membership_id?: string | null
          occurred_at?: string
          reason?: string | null
          to_status: string
        }
        Update: {
          actor_id?: string
          application_id?: string | null
          event?: string
          from_status?: string
          id?: never
          membership_id?: string | null
          occurred_at?: string
          reason?: string | null
          to_status?: string
        }
        Relationships: [
          {
            foreignKeyName: 'membership_events_actor_id_fkey'
            columns: ['actor_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'membership_events_application_id_fkey'
            columns: ['application_id']
            isOneToOne: false
            referencedRelation: 'membership_applications'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'membership_events_membership_id_fkey'
            columns: ['membership_id']
            isOneToOne: false
            referencedRelation: 'memberships'
            referencedColumns: ['id']
          },
        ]
      }
      memberships: {
        Row: {
          application_id: string | null
          approved_by: string
          created_at: string
          ended_on: string | null
          id: string
          member_id: string
          started_on: string
          status: Database['public']['Enums']['membership_status']
          status_reason: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          application_id?: string | null
          approved_by: string
          created_at?: string
          ended_on?: string | null
          id?: string
          member_id: string
          started_on: string
          status?: Database['public']['Enums']['membership_status']
          status_reason?: string | null
          updated_at?: string
        }
        Update: {
          application_id?: string | null
          approved_by?: string
          created_at?: string
          ended_on?: string | null
          id?: string
          member_id?: string
          started_on?: string
          status?: Database['public']['Enums']['membership_status']
          status_reason?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'memberships_application_id_member_id_fkey'
            columns: ['application_id', 'member_id']
            isOneToOne: false
            referencedRelation: 'membership_applications'
            referencedColumns: ['id', 'member_id']
          },
          {
            foreignKeyName: 'memberships_approved_by_fkey'
            columns: ['approved_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'memberships_member_id_fkey'
            columns: ['member_id']
            isOneToOne: false
            referencedRelation: 'members'
            referencedColumns: ['id']
          },
        ]
      }
      notification_outbox: {
        Row: {
          attempts: number
          available_at: string
          channel: Database['public']['Enums']['notification_channel']
          created_at: string
          delivered_at: string | null
          id: string
          last_error: string | null
          params: NonNullable<Json>
          read_at: string | null
          recipient_id: string
          status: Database['public']['Enums']['notification_status']
          template_key: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          available_at?: string
          channel?: Database['public']['Enums']['notification_channel']
          created_at?: string
          delivered_at?: string | null
          id?: string
          last_error?: string | null
          params?: NonNullable<Json>
          read_at?: string | null
          recipient_id: string
          status?: Database['public']['Enums']['notification_status']
          template_key: string
        }
        Update: {
          attempts?: number
          available_at?: string
          channel?: Database['public']['Enums']['notification_channel']
          created_at?: string
          delivered_at?: string | null
          id?: string
          last_error?: string | null
          params?: NonNullable<Json>
          read_at?: string | null
          recipient_id?: string
          status?: Database['public']['Enums']['notification_status']
          template_key?: string
        }
        Relationships: [
          {
            foreignKeyName: 'notification_outbox_recipient_id_fkey'
            columns: ['recipient_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      organization_settings: {
        Row: {
          donations_enabled: boolean
          financial_model: Database['public']['Enums']['financial_model']
          foreign_donations_enabled: boolean
          id: number
          last_change_request_id: string | null
          lending_enabled: boolean
          offline_cash_enabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          donations_enabled?: boolean
          financial_model?: Database['public']['Enums']['financial_model']
          foreign_donations_enabled?: boolean
          id?: number
          last_change_request_id?: string | null
          lending_enabled?: boolean
          offline_cash_enabled?: boolean
          updated_at?: string
        }
        Update: {
          donations_enabled?: boolean
          financial_model?: Database['public']['Enums']['financial_model']
          foreign_donations_enabled?: boolean
          id?: number
          last_change_request_id?: string | null
          lending_enabled?: boolean
          offline_cash_enabled?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'organization_settings_last_change_request_id_fkey'
            columns: ['last_change_request_id']
            isOneToOne: false
            referencedRelation: 'settings_change_requests'
            referencedColumns: ['id']
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          preferred_locale: Database['public']['Enums']['locale_code']
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id: string
          preferred_locale?: Database['public']['Enums']['locale_code']
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          preferred_locale?: Database['public']['Enums']['locale_code']
          updated_at?: string
        }
        Relationships: []
      }
      roles: {
        Row: {
          code: Database['public']['Enums']['app_role']
          description: string
          name: string
        }
        ComputedFields: never
        Insert: {
          code: Database['public']['Enums']['app_role']
          description: string
          name: string
        }
        Update: {
          code?: Database['public']['Enums']['app_role']
          description?: string
          name?: string
        }
        Relationships: []
      }
      settings_change_requests: {
        Row: {
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          id: string
          legal_reference: string
          new_value: string
          requested_at: string
          requested_by: string
          setting: Database['public']['Enums']['setting_name']
          status: Database['public']['Enums']['change_request_status']
        }
        ComputedFields: never
        Insert: {
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          legal_reference: string
          new_value: string
          requested_at?: string
          requested_by: string
          setting: Database['public']['Enums']['setting_name']
          status?: Database['public']['Enums']['change_request_status']
        }
        Update: {
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          legal_reference?: string
          new_value?: string
          requested_at?: string
          requested_by?: string
          setting?: Database['public']['Enums']['setting_name']
          status?: Database['public']['Enums']['change_request_status']
        }
        Relationships: [
          {
            foreignKeyName: 'settings_change_requests_decided_by_fkey'
            columns: ['decided_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'settings_change_requests_requested_by_fkey'
            columns: ['requested_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      staff_profiles: {
        Row: {
          created_at: string
          designation: string | null
          full_name: string
          invited_by: string | null
          is_active: boolean
          status_reason: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          designation?: string | null
          full_name: string
          invited_by?: string | null
          is_active?: boolean
          status_reason?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          designation?: string | null
          full_name?: string
          invited_by?: string | null
          is_active?: boolean
          status_reason?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'staff_profiles_invited_by_fkey'
            columns: ['invited_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'staff_profiles_user_id_fkey'
            columns: ['user_id']
            isOneToOne: true
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      super_admin_change_requests: {
        Row: {
          change: Database['public']['Enums']['super_admin_change']
          decided_at: string | null
          decided_by: string | null
          decision_reason: string | null
          id: string
          reason: string
          requested_at: string
          requested_by: string
          status: Database['public']['Enums']['change_request_status']
          target_user: string
        }
        ComputedFields: never
        Insert: {
          change: Database['public']['Enums']['super_admin_change']
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          reason: string
          requested_at?: string
          requested_by: string
          status?: Database['public']['Enums']['change_request_status']
          target_user: string
        }
        Update: {
          change?: Database['public']['Enums']['super_admin_change']
          decided_at?: string | null
          decided_by?: string | null
          decision_reason?: string | null
          id?: string
          reason?: string
          requested_at?: string
          requested_by?: string
          status?: Database['public']['Enums']['change_request_status']
          target_user?: string
        }
        Relationships: [
          {
            foreignKeyName: 'super_admin_change_requests_decided_by_fkey'
            columns: ['decided_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'super_admin_change_requests_requested_by_fkey'
            columns: ['requested_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'super_admin_change_requests_target_user_fkey'
            columns: ['target_user']
            isOneToOne: false
            referencedRelation: 'staff_profiles'
            referencedColumns: ['user_id']
          },
        ]
      }
      user_roles: {
        Row: {
          granted_at: string
          granted_by: string
          id: string
          reason: string
          revoke_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          role: Database['public']['Enums']['app_role']
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by: string
          id?: string
          reason: string
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role: Database['public']['Enums']['app_role']
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string
          id?: string
          reason?: string
          revoke_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role?: Database['public']['Enums']['app_role']
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'user_roles_granted_by_fkey'
            columns: ['granted_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'user_roles_revoked_by_fkey'
            columns: ['revoked_by']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'user_roles_role_fkey'
            columns: ['role']
            isOneToOne: false
            referencedRelation: 'roles'
            referencedColumns: ['code']
          },
          {
            foreignKeyName: 'user_roles_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'staff_profiles'
            referencedColumns: ['user_id']
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      add_application_document: {
        Args: {
          application_id: string
          kind: Database['public']['Enums']['document_kind']
          mime_type: string
          sha256: string
          size_bytes: number
        }
        Returns: string
      }
      allow_portal_action: {
        Args: { action: string; client_key: string; subject_key: string }
        Returns: boolean
      }
      approve_membership_application: { Args: { application_id: string }; Returns: string }
      approve_setting_change: { Args: { reason: string; request_id: string }; Returns: undefined }
      approve_super_admin_change: {
        Args: { approval_reason: string; request_id: string }
        Returns: undefined
      }
      confirm_document_upload: { Args: { document_id: string }; Returns: undefined }
      create_staff_profile: {
        Args: { staff_designation: string; staff_full_name: string; target_user: string }
        Returns: undefined
      }
      grant_role: {
        Args: {
          grant_reason: string
          granted_role: Database['public']['Enums']['app_role']
          target_user: string
        }
        Returns: string
      }
      log_document_access: { Args: { document_id: string }; Returns: string }
      mark_notification_read: { Args: { notification_id: string }; Returns: undefined }
      member_directory: {
        Args: Record<PropertyKey, never>
        Returns: {
          full_name: string
          member_id: string
          member_no: string
          membership_status: Database['public']['Enums']['membership_status']
        }[]
      }
      my_membership_card: {
        Args: Record<PropertyKey, never>
        Returns: {
          card_token: string
          full_name: string
          member_no: string
          membership_status: Database['public']['Enums']['membership_status']
          started_on: string
        }[]
      }
      reject_membership_application: {
        Args: { application_id: string; reason: string }
        Returns: undefined
      }
      reject_setting_change: { Args: { reason: string; request_id: string }; Returns: undefined }
      reject_super_admin_change: {
        Args: { rejection_reason: string; request_id: string }
        Returns: undefined
      }
      remove_application_document: { Args: { document_id: string }; Returns: string }
      request_membership_information: {
        Args: { application_id: string; reason: string }
        Returns: undefined
      }
      request_setting_change: {
        Args: {
          legal_reference: string
          proposed_value: string
          target: Database['public']['Enums']['setting_name']
        }
        Returns: string
      }
      request_super_admin_change: {
        Args: {
          change_reason: string
          proposed_change: Database['public']['Enums']['super_admin_change']
          target_user: string
        }
        Returns: string
      }
      review_member_document: {
        Args: {
          decision: Database['public']['Enums']['document_status']
          document_id: string
          note: string
        }
        Returns: undefined
      }
      revoke_role: {
        Args: {
          revocation_reason: string
          revoked_role: Database['public']['Enums']['app_role']
          target_user: string
        }
        Returns: undefined
      }
      save_membership_application: {
        Args: {
          address_line: string
          date_of_birth: string
          district: string
          email: string
          full_name: string
          occupation: string
          pin_code: string
        }
        Returns: string
      }
      set_membership_status: {
        Args: {
          member_id: string
          new_status: Database['public']['Enums']['membership_status']
          reason: string
        }
        Returns: undefined
      }
      set_staff_active: {
        Args: { change_reason: string; make_active: boolean; target_user: string }
        Returns: undefined
      }
      staff_names: {
        Args: { user_ids: string[] }
        Returns: {
          full_name: string
          user_id: string
        }[]
      }
      start_membership_review: { Args: { application_id: string }; Returns: undefined }
      submit_membership_application: {
        Args: {
          application_id: string
          consent_locale: Database['public']['Enums']['locale_code']
          consent_version: string
        }
        Returns: string
      }
      update_my_profile: {
        Args: { new_display_name: string; new_locale: Database['public']['Enums']['locale_code'] }
        Returns: undefined
      }
      verify_member_card: {
        Args: { card_token: string; client_key: string }
        Returns: {
          first_name: string
          is_active: boolean
          member_no: string
          outcome: string
        }[]
      }
    }
    Enums: {
      app_role:
        | 'super_admin'
        | 'society_admin'
        | 'membership_officer'
        | 'loan_officer'
        | 'committee_member'
        | 'finance_officer'
        | 'collection_officer'
        | 'auditor'
      application_status:
        | 'draft'
        | 'submitted'
        | 'under_review'
        | 'info_required'
        | 'approved'
        | 'rejected'
        | 'withdrawn'
      change_request_status: 'pending' | 'approved' | 'rejected'
      consent_purpose:
        'membership_terms' | 'data_processing' | 'sms_notifications' | 'email_notifications'
      document_kind: 'photo' | 'identity_proof' | 'address_proof' | 'other'
      document_status: 'pending' | 'verified' | 'rejected'
      financial_model: 'contributions_only' | 'authorized_savings'
      locale_code: 'en' | 'ur' | 'te'
      membership_status: 'active' | 'suspended' | 'exited'
      notification_channel: 'in_app' | 'sms' | 'email' | 'push'
      notification_status: 'pending' | 'delivered' | 'failed' | 'cancelled'
      setting_name:
        | 'financial_model'
        | 'lending_enabled'
        | 'donations_enabled'
        | 'offline_cash_enabled'
        | 'foreign_donations_enabled'
      super_admin_change: 'grant' | 'revoke'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] & DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema['Tables'] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema['Enums'] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema['CompositeTypes'] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        'super_admin',
        'society_admin',
        'membership_officer',
        'loan_officer',
        'committee_member',
        'finance_officer',
        'collection_officer',
        'auditor',
      ],
      application_status: [
        'draft',
        'submitted',
        'under_review',
        'info_required',
        'approved',
        'rejected',
        'withdrawn',
      ],
      change_request_status: ['pending', 'approved', 'rejected'],
      consent_purpose: [
        'membership_terms',
        'data_processing',
        'sms_notifications',
        'email_notifications',
      ],
      document_kind: ['photo', 'identity_proof', 'address_proof', 'other'],
      document_status: ['pending', 'verified', 'rejected'],
      financial_model: ['contributions_only', 'authorized_savings'],
      locale_code: ['en', 'ur', 'te'],
      membership_status: ['active', 'suspended', 'exited'],
      notification_channel: ['in_app', 'sms', 'email', 'push'],
      notification_status: ['pending', 'delivered', 'failed', 'cancelled'],
      setting_name: [
        'financial_model',
        'lending_enabled',
        'donations_enabled',
        'offline_cash_enabled',
        'foreign_donations_enabled',
      ],
      super_admin_change: ['grant', 'revoke'],
    },
  },
} as const
