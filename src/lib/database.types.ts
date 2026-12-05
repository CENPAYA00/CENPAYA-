export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      account_controls: {
        Row: {
          country_iso: string | null
          is_banned: boolean
          is_deactivated: boolean
          is_email_verified: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          country_iso?: string | null
          is_banned?: boolean
          is_deactivated?: boolean
          is_email_verified?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          country_iso?: string | null
          is_banned?: boolean
          is_deactivated?: boolean
          is_email_verified?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "account_controls_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_access: {
        Row: {
          created_at: string
          last_used_at: string | null
          password_hash: string
          phone_number: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_used_at?: string | null
          password_hash: string
          phone_number?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_used_at?: string | null
          password_hash?: string
          phone_number?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_access_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_audit_log: {
        Row: {
          action: string
          actor_id: string | null
          created_at: string
          id: string
          ip_address: unknown
          new_value: Json | null
          old_value: Json | null
          target_id: string | null
          target_table: string | null
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          new_value?: Json | null
          old_value?: Json | null
          target_id?: string | null
          target_table?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          created_at?: string
          id?: string
          ip_address?: unknown
          new_value?: Json | null
          old_value?: Json | null
          target_id?: string | null
          target_table?: string | null
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_audit_log_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_permissions: {
        Row: {
          granted_at: string
          granted_by: string | null
          id: string
          permission_key: string
          revoked_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          permission_key: string
          revoked_at?: string | null
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          id?: string
          permission_key?: string
          revoked_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_permissions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_report_reviews: {
        Row: {
          created_at: string
          decision: string
          id: string
          note: string | null
          report_id: string
          reviewer_user_id: string
          target_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decision: string
          id?: string
          note?: string | null
          report_id: string
          reviewer_user_id: string
          target_type: string
        }
        Update: {
          created_at?: string
          decision?: string
          id?: string
          note?: string | null
          report_id?: string
          reviewer_user_id?: string
          target_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_report_reviews_reviewer_user_id_fkey"
            columns: ["reviewer_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      aggregator_fees: {
        Row: {
          action: string
          country_iso: string
          fee_fixed: number
          fee_pct: number
          id: string
          is_active: boolean
          max_amount: number | null
          min_amount: number | null
          payment_method: string
          provider_name: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          country_iso: string
          fee_fixed?: number
          fee_pct?: number
          id?: string
          is_active?: boolean
          max_amount?: number | null
          min_amount?: number | null
          payment_method: string
          provider_name: string
          updated_at?: string | null
        }
        Update: {
          action?: string
          country_iso?: string
          fee_fixed?: number
          fee_pct?: number
          id?: string
          is_active?: boolean
          max_amount?: number | null
          min_amount?: number | null
          payment_method?: string
          provider_name?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      ai_indicator_results: {
        Row: {
          classification: string
          confidence: number | null
          listing_id: string
          listing_type: string
          media_classification: string
          media_confidence: number | null
          media_reason: string
          media_status: string
          model: string | null
          reason: string
          seller_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          classification: string
          confidence?: number | null
          listing_id: string
          listing_type: string
          media_classification: string
          media_confidence?: number | null
          media_reason: string
          media_status: string
          model?: string | null
          reason: string
          seller_id: string
          status: string
          updated_at?: string
        }
        Update: {
          classification?: string
          confidence?: number | null
          listing_id?: string
          listing_type?: string
          media_classification?: string
          media_confidence?: number | null
          media_reason?: string
          media_status?: string
          model?: string | null
          reason?: string
          seller_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_indicator_results_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: true
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_indicator_results_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage_log: {
        Row: {
          cached_tokens: number
          completion_tokens: number
          cost_usd: number
          created_at: string
          feature: string | null
          id: number
          latency_ms: number | null
          model: string
          prompt_tokens: number
          provider: string
          status: string
          thread_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cached_tokens?: number
          completion_tokens?: number
          cost_usd?: number
          created_at?: string
          feature?: string | null
          id?: never
          latency_ms?: number | null
          model: string
          prompt_tokens?: number
          provider: string
          status?: string
          thread_id?: string | null
          user_id?: string | null
        }
        Update: {
          cached_tokens?: number
          completion_tokens?: number
          cost_usd?: number
          created_at?: string
          feature?: string | null
          id?: never
          latency_ms?: number | null
          model?: string
          prompt_tokens?: number
          provider?: string
          status?: string
          thread_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_usage_log_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_video_indicator_results: {
        Row: {
          classification: string
          confidence: number | null
          model: string | null
          reason: string
          sampled_frames: number
          status: string
          updated_at: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          classification: string
          confidence?: number | null
          model?: string | null
          reason: string
          sampled_frames: number
          status: string
          updated_at?: string
          video_id: string
        }
        Update: {
          classification?: string
          confidence?: number | null
          model?: string | null
          reason?: string
          sampled_frames?: number
          status?: string
          updated_at?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_video_indicator_results_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: true
            referencedRelation: "video_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      app_setting_rules: {
        Row: {
          key: string
          kind: string
          max_value: number | null
          min_value: number | null
        }
        ComputedFields: never
        Insert: {
          key: string
          kind: string
          max_value?: number | null
          min_value?: number | null
        }
        Update: {
          key?: string
          kind?: string
          max_value?: number | null
          min_value?: number | null
        }
        Relationships: []
      }
      app_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      boost_charges: {
        Row: {
          amount: number
          boost_id: string
          charged_at: string
          currency_code: string
          duration_hours: number | null
          expires_at: string | null
          failure_reason: string | null
          ledger_id: string | null
          listing_id: string
          refunded_at: string | null
          source: string
          starts_at: string | null
          status: string
          tier_code: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          boost_id: string
          charged_at?: string
          currency_code: string
          duration_hours?: number | null
          expires_at?: string | null
          failure_reason?: string | null
          ledger_id?: string | null
          listing_id: string
          refunded_at?: string | null
          source?: string
          starts_at?: string | null
          status?: string
          tier_code: string
          user_id: string
        }
        Update: {
          amount?: number
          boost_id?: string
          charged_at?: string
          currency_code?: string
          duration_hours?: number | null
          expires_at?: string | null
          failure_reason?: string | null
          ledger_id?: string | null
          listing_id?: string
          refunded_at?: string | null
          source?: string
          starts_at?: string | null
          status?: string
          tier_code?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "boost_charges_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      boost_tiers: {
        Row: {
          code: string
          created_at: string
          currency_code: string
          duration_hours: number
          id: number
          is_active: boolean
          label: string
          price: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          currency_code?: string
          duration_hours: number
          id?: never
          is_active?: boolean
          label: string
          price: number
        }
        Update: {
          code?: string
          created_at?: string
          currency_code?: string
          duration_hours?: number
          id?: never
          is_active?: boolean
          label?: string
          price?: number
        }
        Relationships: []
      }
      cache_invalidation_outbox: {
        Row: {
          attempts: number
          cache_key: string
          claimed_at: string | null
          created_at: string
          id: number
          processed_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          cache_key: string
          claimed_at?: string | null
          created_at?: string
          id?: never
          processed_at?: string | null
        }
        Update: {
          attempts?: number
          cache_key?: string
          claimed_at?: string | null
          created_at?: string
          id?: never
          processed_at?: string | null
        }
        Relationships: []
      }
      chat_message_ai_insights: {
        Row: {
          actions: NonNullable<Json>
          created_at: string
          intent: string | null
          language: string | null
          message_id: string
          model: string
          payload: NonNullable<Json>
          schema_version: number
          sentiment: string | null
          sentiment_score: number | null
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          actions?: NonNullable<Json>
          created_at?: string
          intent?: string | null
          language?: string | null
          message_id: string
          model: string
          payload?: NonNullable<Json>
          schema_version?: number
          sentiment?: string | null
          sentiment_score?: number | null
          thread_id: string
        }
        Update: {
          actions?: NonNullable<Json>
          created_at?: string
          intent?: string | null
          language?: string | null
          message_id?: string
          model?: string
          payload?: NonNullable<Json>
          schema_version?: number
          sentiment?: string | null
          sentiment_score?: number | null
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_message_ai_insights_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: true
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_message_ai_insights_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_message_attachments: {
        Row: {
          created_at: string
          file_size_bytes: number
          id: string
          message_id: string
          mime_type: string
          original_name: string
          r2_object_key: string
          sender_id: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_size_bytes: number
          id?: string
          message_id: string
          mime_type: string
          original_name: string
          r2_object_key: string
          sender_id: string
          thread_id: string
        }
        Update: {
          created_at?: string
          file_size_bytes?: number
          id?: string
          message_id?: string
          mime_type?: string
          original_name?: string
          r2_object_key?: string
          sender_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_message_attachments_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_message_attachments_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_message_attachments_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_message_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          message_id: string
          reason: string
          reporter_id: string
          reviewed_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          message_id: string
          reason: string
          reporter_id: string
          reviewed_at?: string | null
          status: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          message_id?: string
          reason?: string
          reporter_id?: string
          reviewed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_message_reports_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_message_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_message_user_deletions: {
        Row: {
          deleted_at: string
          message_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          deleted_at: string
          message_id: string
          user_id: string
        }
        Update: {
          deleted_at?: string
          message_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_message_user_deletions_message_id_fkey"
            columns: ["message_id"]
            isOneToOne: false
            referencedRelation: "chat_messages"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_message_user_deletions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          client_msg_id: string | null
          created_at: string
          delivered_at: string | null
          disappears_at: string | null
          id: string
          media_duration_seconds: number | null
          media_key: string | null
          media_url: string | null
          message_text: string | null
          message_type: string
          read_at: string | null
          sender_id: string
          seq: number | null
          shared_post_id: string | null
          status: string
          thread_id: string
          updated_at: string
          video_asset_id: string | null
        }
        ComputedFields: never
        Insert: {
          client_msg_id?: string | null
          created_at?: string
          delivered_at?: string | null
          disappears_at?: string | null
          id?: string
          media_duration_seconds?: number | null
          media_key?: string | null
          media_url?: string | null
          message_text?: string | null
          message_type: string
          read_at?: string | null
          sender_id: string
          seq?: number | null
          shared_post_id?: string | null
          status: string
          thread_id: string
          updated_at?: string
          video_asset_id?: string | null
        }
        Update: {
          client_msg_id?: string | null
          created_at?: string
          delivered_at?: string | null
          disappears_at?: string | null
          id?: string
          media_duration_seconds?: number | null
          media_key?: string | null
          media_url?: string | null
          message_text?: string | null
          message_type?: string
          read_at?: string | null
          sender_id?: string
          seq?: number | null
          shared_post_id?: string | null
          status?: string
          thread_id?: string
          updated_at?: string
          video_asset_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_messages_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_thread_members: {
        Row: {
          chat_theme: string
          disappearing_seconds: number | null
          joined_at: string
          last_read_at: string | null
          left_at: string | null
          role: string
          thread_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chat_theme: string
          disappearing_seconds?: number | null
          joined_at: string
          last_read_at?: string | null
          left_at?: string | null
          role: string
          thread_id: string
          user_id: string
        }
        Update: {
          chat_theme?: string
          disappearing_seconds?: number | null
          joined_at?: string
          last_read_at?: string | null
          left_at?: string | null
          role?: string
          thread_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_thread_members_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chat_thread_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_threads: {
        Row: {
          admins_only_info: boolean
          admins_only_messages: boolean
          avatar_key: string | null
          created_at: string
          created_by: string
          description: string | null
          direct_key: string | null
          disappearing_seconds: number | null
          id: string
          last_message_at: string | null
          last_seq: number
          thread_type: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          admins_only_info?: boolean
          admins_only_messages?: boolean
          avatar_key?: string | null
          created_at?: string
          created_by: string
          description?: string | null
          direct_key?: string | null
          disappearing_seconds?: number | null
          id?: string
          last_message_at?: string | null
          last_seq?: number
          thread_type: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          admins_only_info?: boolean
          admins_only_messages?: boolean
          avatar_key?: string | null
          created_at?: string
          created_by?: string
          description?: string | null
          direct_key?: string | null
          disappearing_seconds?: number | null
          id?: string
          last_message_at?: string | null
          last_seq?: number
          thread_type?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_threads_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_posts: {
        Row: {
          added_at: string
          collection_id: string
          position: number
          post_id: string
        }
        ComputedFields: never
        Insert: {
          added_at: string
          collection_id: string
          position: number
          post_id: string
        }
        Update: {
          added_at?: string
          collection_id?: string
          position?: number
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "collection_posts_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "content_collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_posts_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_mentions: {
        Row: {
          comment_id: string
          created_at: string
          id: string
          mentioned_user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          id?: string
          mentioned_user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          id?: string
          mentioned_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_mentions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_mentions_mentioned_user_id_fkey"
            columns: ["mentioned_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_reactions: {
        Row: {
          comment_id: string
          created_at: string
          reaction_type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          reaction_type: string
          user_id: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          reaction_type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_reactions_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      comment_reports: {
        Row: {
          comment_id: string
          created_at: string
          details: string | null
          id: string
          moderator_id: string | null
          moderator_note: string | null
          reason: string
          reporter_id: string
          reviewed_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          details?: string | null
          id?: string
          moderator_id?: string | null
          moderator_note?: string | null
          reason: string
          reporter_id: string
          reviewed_at?: string | null
          status: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          details?: string | null
          id?: string
          moderator_id?: string | null
          moderator_note?: string | null
          reason?: string
          reporter_id?: string
          reviewed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "comment_reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_reports_moderator_id_fkey"
            columns: ["moderator_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "comment_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      communities: {
        Row: {
          avatar_key: string | null
          category: string | null
          cover_image_key: string | null
          created_at: string
          description: string | null
          id: string
          membership_policy: string
          name: string
          owner_id: string
          slug: string
          status: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          avatar_key?: string | null
          category?: string | null
          cover_image_key?: string | null
          created_at?: string
          description?: string | null
          id?: string
          membership_policy: string
          name: string
          owner_id: string
          slug: string
          status: string
          updated_at?: string
          visibility: string
        }
        Update: {
          avatar_key?: string | null
          category?: string | null
          cover_image_key?: string | null
          created_at?: string
          description?: string | null
          id?: string
          membership_policy?: string
          name?: string
          owner_id?: string
          slug?: string
          status?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "communities_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      community_comment_reports: {
        Row: {
          comment_id: string
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          comment_id: string
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          status: string
          updated_at?: string
        }
        Update: {
          comment_id?: string
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_comment_reports_comment_id_fkey"
            columns: ["comment_id"]
            isOneToOne: false
            referencedRelation: "community_post_comments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_comment_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      community_invitations: {
        Row: {
          community_id: string
          created_at: string
          expires_at: string | null
          id: string
          invitee_id: string
          inviter_id: string
          message: string | null
          responded_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          created_at?: string
          expires_at?: string | null
          id?: string
          invitee_id: string
          inviter_id: string
          message?: string | null
          responded_at?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          community_id?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          invitee_id?: string
          inviter_id?: string
          message?: string | null
          responded_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_invitations_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_invitations_invitee_id_fkey"
            columns: ["invitee_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_invitations_inviter_id_fkey"
            columns: ["inviter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      community_members: {
        Row: {
          community_id: string
          joined_at: string
          membership_status: string
          role: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          joined_at: string
          membership_status: string
          role: string
          updated_at?: string
          user_id: string
        }
        Update: {
          community_id?: string
          joined_at?: string
          membership_status?: string
          role?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_members_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      community_membership_requests: {
        Row: {
          community_id: string
          created_at: string
          id: string
          message: string | null
          responded_at: string | null
          review_message: string | null
          reviewed_by: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          created_at?: string
          id?: string
          message?: string | null
          responded_at?: string | null
          review_message?: string | null
          reviewed_by?: string | null
          status: string
          updated_at?: string
          user_id: string
        }
        Update: {
          community_id?: string
          created_at?: string
          id?: string
          message?: string | null
          responded_at?: string | null
          review_message?: string | null
          reviewed_by?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_membership_requests_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_membership_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_membership_requests_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      community_poll_options: {
        Row: {
          created_at: string
          id: string
          option_text: string
          poll_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          option_text: string
          poll_id: string
          position: number
        }
        Update: {
          created_at?: string
          id?: string
          option_text?: string
          poll_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "community_poll_options_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "community_post_polls"
            referencedColumns: ["id"]
          },
        ]
      }
      community_poll_votes: {
        Row: {
          created_at: string
          id: string
          option_id: string
          poll_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          option_id: string
          poll_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          option_id?: string
          poll_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_poll_votes_option_id_fkey"
            columns: ["option_id"]
            isOneToOne: false
            referencedRelation: "community_poll_options"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_poll_votes_poll_id_fkey"
            columns: ["poll_id"]
            isOneToOne: false
            referencedRelation: "community_post_polls"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_poll_votes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      community_post_comments: {
        Row: {
          author_id: string
          community_post_id: string
          content: string
          created_at: string
          deleted_at: string | null
          id: string
          parent_comment_id: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          community_post_id: string
          content: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          parent_comment_id?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          community_post_id?: string
          content?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          parent_comment_id?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_post_comments_community_post_id_fkey"
            columns: ["community_post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_post_polls: {
        Row: {
          allow_vote_change: boolean
          closes_at: string | null
          community_post_id: string
          created_at: string
          id: string
          question: string
          results_visibility: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          allow_vote_change: boolean
          closes_at?: string | null
          community_post_id: string
          created_at?: string
          id?: string
          question: string
          results_visibility: string
          status: string
          updated_at?: string
        }
        Update: {
          allow_vote_change?: boolean
          closes_at?: string | null
          community_post_id?: string
          created_at?: string
          id?: string
          question?: string
          results_visibility?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_polls_community_post_id_fkey"
            columns: ["community_post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      community_post_reactions: {
        Row: {
          community_post_id: string
          created_at: string
          id: string
          reaction_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          community_post_id: string
          created_at?: string
          id?: string
          reaction_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          community_post_id?: string
          created_at?: string
          id?: string
          reaction_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_reactions_community_post_id_fkey"
            columns: ["community_post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_post_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      community_post_reports: {
        Row: {
          community_post_id: string
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          community_post_id: string
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          status: string
          updated_at?: string
        }
        Update: {
          community_post_id?: string
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_post_reports_community_post_id_fkey"
            columns: ["community_post_id"]
            isOneToOne: false
            referencedRelation: "community_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_post_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      community_posts: {
        Row: {
          author_id: string
          comments_enabled: boolean
          community_id: string
          content: string
          created_at: string
          deleted_at: string | null
          id: string
          is_pinned: boolean
          post_type: string
          published_at: string | null
          status: string
          title: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          comments_enabled: boolean
          community_id: string
          content: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_pinned: boolean
          post_type: string
          published_at?: string | null
          status: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          author_id?: string
          comments_enabled?: boolean
          community_id?: string
          content?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          is_pinned?: boolean
          post_type?: string
          published_at?: string | null
          status?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_posts_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
        ]
      }
      community_reports: {
        Row: {
          community_id: string
          created_at: string
          details: string | null
          id: string
          reason: string
          reporter_id: string
          reviewed_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          community_id: string
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reporter_id: string
          reviewed_at?: string | null
          status: string
        }
        Update: {
          community_id?: string
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reporter_id?: string
          reviewed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "community_reports_community_id_fkey"
            columns: ["community_id"]
            isOneToOne: false
            referencedRelation: "communities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "community_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      content_collections: {
        Row: {
          cover_image_key: string | null
          created_at: string
          description: string | null
          id: string
          name: string
          updated_at: string
          user_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          cover_image_key?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name: string
          updated_at?: string
          user_id: string
          visibility: string
        }
        Update: {
          cover_image_key?: string | null
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_collections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      country_price_overrides: {
        Row: {
          amount: number
          country_iso: string
          currency_code: string
          is_active: boolean
          price_key: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          country_iso: string
          currency_code: string
          is_active?: boolean
          price_key: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          amount?: number
          country_iso?: string
          currency_code?: string
          is_active?: boolean
          price_key?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "country_price_overrides_country_iso_fkey"
            columns: ["country_iso"]
            isOneToOne: false
            referencedRelation: "regional_market_configurations"
            referencedColumns: ["country_iso"]
          },
          {
            foreignKeyName: "country_price_overrides_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      currencies: {
        Row: {
          code: string
          is_active: number
          name: string
          symbol: string
        }
        ComputedFields: never
        Insert: {
          code: string
          is_active?: number
          name: string
          symbol: string
        }
        Update: {
          code?: string
          is_active?: number
          name?: string
          symbol?: string
        }
        Relationships: []
      }
      dispute_evidence: {
        Row: {
          created_at: string
          dispute_id: string
          file_type: string | null
          file_url: string
          id: string
          note: string | null
          uploaded_by: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dispute_id: string
          file_type?: string | null
          file_url: string
          id?: string
          note?: string | null
          uploaded_by: string
        }
        Update: {
          created_at?: string
          dispute_id?: string
          file_type?: string | null
          file_url?: string
          id?: string
          note?: string | null
          uploaded_by?: string
        }
        Relationships: [
          {
            foreignKeyName: "dispute_evidence_dispute_id_fkey"
            columns: ["dispute_id"]
            isOneToOne: false
            referencedRelation: "order_disputes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispute_evidence_uploaded_by_fkey"
            columns: ["uploaded_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      dispute_evidence_lockers: {
        Row: {
          created_at: string | null
          dispute_id: string
          id: string
          proof_image_or_doc_url: string
          uploader_id: string
          uploader_role_context: string
          written_statement: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          dispute_id: string
          id?: string
          proof_image_or_doc_url: string
          uploader_id: string
          uploader_role_context: string
          written_statement?: string | null
        }
        Update: {
          created_at?: string | null
          dispute_id?: string
          id?: string
          proof_image_or_doc_url?: string
          uploader_id?: string
          uploader_role_context?: string
          written_statement?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "dispute_evidence_lockers_dispute_id_fkey"
            columns: ["dispute_id"]
            isOneToOne: false
            referencedRelation: "order_disputes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "dispute_evidence_lockers_uploader_id_fkey"
            columns: ["uploader_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      engineering_appointments: {
        Row: {
          appointed_at: string
          appointed_by: string
          engineering_role: string
          id: string
          is_lead: boolean
          removed_at: string | null
          removed_by: string | null
          role_description: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          appointed_at?: string
          appointed_by: string
          engineering_role: string
          id?: string
          is_lead?: boolean
          removed_at?: string | null
          removed_by?: string | null
          role_description: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          appointed_at?: string
          appointed_by?: string
          engineering_role?: string
          id?: string
          is_lead?: boolean
          removed_at?: string | null
          removed_by?: string | null
          role_description?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "engineering_appointments_appointed_by_fkey"
            columns: ["appointed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "engineering_appointments_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "engineering_appointments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      engineering_audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          details_json: NonNullable<Json>
          id: string
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          details_json: NonNullable<Json>
          id?: string
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          details_json?: NonNullable<Json>
          id?: string
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "engineering_audit_logs_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "engineering_audit_logs_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      engineering_task_updates: {
        Row: {
          attachment_url: string | null
          author_user_id: string
          body: string | null
          created_at: string
          id: string
          task_id: string
          update_type: string
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          author_user_id: string
          body?: string | null
          created_at?: string
          id?: string
          task_id: string
          update_type: string
        }
        Update: {
          attachment_url?: string | null
          author_user_id?: string
          body?: string | null
          created_at?: string
          id?: string
          task_id?: string
          update_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "engineering_task_updates_author_user_id_fkey"
            columns: ["author_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "engineering_task_updates_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "engineering_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      engineering_tasks: {
        Row: {
          assigned_by_user_id: string
          assigned_to_user_id: string
          completed_at: string | null
          created_at: string
          description: string
          due_at: string | null
          id: string
          status: string
          supervisor_user_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_by_user_id: string
          assigned_to_user_id: string
          completed_at?: string | null
          created_at?: string
          description: string
          due_at?: string | null
          id?: string
          status: string
          supervisor_user_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          assigned_by_user_id?: string
          assigned_to_user_id?: string
          completed_at?: string | null
          created_at?: string
          description?: string
          due_at?: string | null
          id?: string
          status?: string
          supervisor_user_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "engineering_tasks_assigned_by_user_id_fkey"
            columns: ["assigned_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "engineering_tasks_assigned_to_user_id_fkey"
            columns: ["assigned_to_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "engineering_tasks_supervisor_user_id_fkey"
            columns: ["supervisor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      escrow_auto_release_failures: {
        Row: {
          attempted_status: string
          error_message: string
          id: string
          occurred_at: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          attempted_status: string
          error_message: string
          id?: string
          occurred_at?: string
          order_id: string
        }
        Update: {
          attempted_status?: string
          error_message?: string
          id?: string
          occurred_at?: string
          order_id?: string
        }
        Relationships: []
      }
      feature_flags: {
        Row: {
          description: string | null
          enabled: boolean
          key: string
          rollout_percent: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          enabled: boolean
          key: string
          rollout_percent: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          description?: string | null
          enabled?: boolean
          key?: string
          rollout_percent?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      fraud_flags: {
        Row: {
          created_at: string
          id: string
          reason: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          reason: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          reason?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "fraud_flags_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      friend_requests: {
        Row: {
          created_at: string
          id: string
          recipient_id: string
          requester_id: string
          responded_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          recipient_id: string
          requester_id: string
          responded_at?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          recipient_id?: string
          requester_id?: string
          responded_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "friend_requests_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friend_requests_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      friendships: {
        Row: {
          created_at: string
          source_request_id: string | null
          user_a_id: string
          user_b_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          source_request_id?: string | null
          user_a_id: string
          user_b_id: string
        }
        Update: {
          created_at?: string
          source_request_id?: string | null
          user_a_id?: string
          user_b_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "friendships_user_a_id_fkey"
            columns: ["user_a_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "friendships_user_b_id_fkey"
            columns: ["user_b_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      gateway_reconciliation_batches: {
        Row: {
          batch_date: string | null
          batch_reference: string
          currency_code: string
          discrepancy_total: number | null
          gateway_name: string
          id: string
          matched_count: number | null
          mismatched_count: number | null
          net_settlement_disbursed: number
          processed_at: string | null
          reconciliation_status: string
          total_fees_charged_by_gateway: number
          total_gross_volume: number
          unmatched_gateway: number | null
          unmatched_internal: number | null
        }
        ComputedFields: never
        Insert: {
          batch_date?: string | null
          batch_reference: string
          currency_code: string
          discrepancy_total?: number | null
          gateway_name: string
          id?: string
          matched_count?: number | null
          mismatched_count?: number | null
          net_settlement_disbursed: number
          processed_at?: string | null
          reconciliation_status?: string
          total_fees_charged_by_gateway: number
          total_gross_volume: number
          unmatched_gateway?: number | null
          unmatched_internal?: number | null
        }
        Update: {
          batch_date?: string | null
          batch_reference?: string
          currency_code?: string
          discrepancy_total?: number | null
          gateway_name?: string
          id?: string
          matched_count?: number | null
          mismatched_count?: number | null
          net_settlement_disbursed?: number
          processed_at?: string | null
          reconciliation_status?: string
          total_fees_charged_by_gateway?: number
          total_gross_volume?: number
          unmatched_gateway?: number | null
          unmatched_internal?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "gateway_reconciliation_batches_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
        ]
      }
      gateway_webhook_events: {
        Row: {
          amount: number | null
          currency_code: string | null
          event_key: string
          id: string
          normalized_status: string
          outcome: string | null
          payload_hash: string
          processed_at: string | null
          provider: string
          received_at: string
          reference: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          currency_code?: string | null
          event_key: string
          id?: string
          normalized_status: string
          outcome?: string | null
          payload_hash: string
          processed_at?: string | null
          provider: string
          received_at?: string
          reference?: string | null
        }
        Update: {
          amount?: number | null
          currency_code?: string | null
          event_key?: string
          id?: string
          normalized_status?: string
          outcome?: string | null
          payload_hash?: string
          processed_at?: string | null
          provider?: string
          received_at?: string
          reference?: string | null
        }
        Relationships: []
      }
      hashtags: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      legal_document_versions: {
        Row: {
          body_hash: string
          body_markdown: string
          created_at: string
          document_id: string
          effective_from: string
          effective_until: string | null
          id: string
          language: string
          published_by: string | null
          version_label: string
        }
        ComputedFields: never
        Insert: {
          body_hash: string
          body_markdown: string
          created_at?: string
          document_id: string
          effective_from?: string
          effective_until?: string | null
          id?: string
          language?: string
          published_by?: string | null
          version_label: string
        }
        Update: {
          body_hash?: string
          body_markdown?: string
          created_at?: string
          document_id?: string
          effective_from?: string
          effective_until?: string | null
          id?: string
          language?: string
          published_by?: string | null
          version_label?: string
        }
        Relationships: [
          {
            foreignKeyName: "legal_document_versions_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "legal_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "legal_document_versions_published_by_fkey"
            columns: ["published_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      legal_documents: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          id: string
          is_required: boolean
          slug: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_required?: boolean
          slug: string
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          is_required?: boolean
          slug?: string
          title?: string
        }
        Relationships: []
      }
      listing_categories: {
        Row: {
          created_at: string
          description: string | null
          display_name: string
          display_order: number
          icon: string | null
          id: string
          is_active: boolean
          legacy_kind: string | null
          listing_type: string
          parent_id: string | null
          section: string | null
          slug: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          display_name: string
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          legacy_kind?: string | null
          listing_type: string
          parent_id?: string | null
          section?: string | null
          slug: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          display_name?: string
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          legacy_kind?: string | null
          listing_type?: string
          parent_id?: string | null
          section?: string | null
          slug?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      listings: {
        Row: {
          availability: string | null
          boost_amount_paid: number | null
          boost_paid_at: string | null
          boost_tier: string | null
          boosted_until: string | null
          category: string | null
          category_id: string | null
          condition: string | null
          created_at: string
          currency_code: string
          delivery_required: boolean
          description: string | null
          documents: string[] | null
          documents_json: Json | null
          estimated_delivery_days: number | null
          hide_from_friends: boolean
          id: string
          images: string[] | null
          images_json: Json | null
          is_active: boolean | null
          is_demo: boolean
          listing_type: string
          location: string | null
          location_city: string | null
          location_country: string | null
          location_region: string | null
          media_purged_at: string | null
          moderation_reason: string | null
          moderation_status: string
          price: number | null
          price_is_range: boolean
          price_max: number | null
          price_min: number | null
          price_type: string
          published_at: string | null
          purge_after: string | null
          removed_at: string | null
          removed_by: string | null
          sale_state: string
          search_vector: unknown
          seller_id: string
          sold_at: string | null
          status: string
          title: string
          updated_at: string
          video_duration_seconds: number | null
          video_thumb_url: string | null
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          availability?: string | null
          boost_amount_paid?: number | null
          boost_paid_at?: string | null
          boost_tier?: string | null
          boosted_until?: string | null
          category?: string | null
          category_id?: string | null
          condition?: string | null
          created_at?: string
          currency_code?: string
          delivery_required?: boolean
          description?: string | null
          documents?: string[] | null
          documents_json?: Json | null
          estimated_delivery_days?: number | null
          hide_from_friends?: boolean
          id?: string
          images?: string[] | null
          images_json?: Json | null
          is_active?: boolean | null
          is_demo?: boolean
          listing_type?: string
          location?: string | null
          location_city?: string | null
          location_country?: string | null
          location_region?: string | null
          media_purged_at?: string | null
          moderation_reason?: string | null
          moderation_status?: string
          price?: number | null
          price_is_range?: boolean
          price_max?: number | null
          price_min?: number | null
          price_type?: string
          published_at?: string | null
          purge_after?: string | null
          removed_at?: string | null
          removed_by?: string | null
          sale_state?: string
          search_vector?: never
          seller_id: string
          sold_at?: string | null
          status?: string
          title: string
          updated_at?: string
          video_duration_seconds?: number | null
          video_thumb_url?: string | null
          video_url?: string | null
        }
        Update: {
          availability?: string | null
          boost_amount_paid?: number | null
          boost_paid_at?: string | null
          boost_tier?: string | null
          boosted_until?: string | null
          category?: string | null
          category_id?: string | null
          condition?: string | null
          created_at?: string
          currency_code?: string
          delivery_required?: boolean
          description?: string | null
          documents?: string[] | null
          documents_json?: Json | null
          estimated_delivery_days?: number | null
          hide_from_friends?: boolean
          id?: string
          images?: string[] | null
          images_json?: Json | null
          is_active?: boolean | null
          is_demo?: boolean
          listing_type?: string
          location?: string | null
          location_city?: string | null
          location_country?: string | null
          location_region?: string | null
          media_purged_at?: string | null
          moderation_reason?: string | null
          moderation_status?: string
          price?: number | null
          price_is_range?: boolean
          price_max?: number | null
          price_min?: number | null
          price_type?: string
          published_at?: string | null
          purge_after?: string | null
          removed_at?: string | null
          removed_by?: string | null
          sale_state?: string
          search_vector?: never
          seller_id?: string
          sold_at?: string | null
          status?: string
          title?: string
          updated_at?: string
          video_duration_seconds?: number | null
          video_thumb_url?: string | null
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "listings_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "listing_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "listings_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_conversations: {
        Row: {
          buyer_id: string
          created_at: string
          id: string
          last_message_at: string | null
          listing_id: string
          seller_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          buyer_id: string
          created_at?: string
          id?: string
          last_message_at?: string | null
          listing_id: string
          seller_id: string
          status: string
          updated_at?: string
        }
        Update: {
          buyer_id?: string
          created_at?: string
          id?: string
          last_message_at?: string | null
          listing_id?: string
          seller_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_conversations_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_conversations_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_conversations_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_favorites: {
        Row: {
          created_at: string
          listing_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          listing_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          listing_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_favorites_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_favorites_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_listing_media: {
        Row: {
          alt_text: string | null
          created_at: string
          file_size_bytes: number
          height: number | null
          id: string
          listing_id: string
          mime_type: string
          position: number
          r2_object_key: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          file_size_bytes: number
          height?: number | null
          id?: string
          listing_id: string
          mime_type: string
          position: number
          r2_object_key: string
          width?: number | null
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          file_size_bytes?: number
          height?: number | null
          id?: string
          listing_id?: string
          mime_type?: string
          position?: number
          r2_object_key?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_listing_media_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_listing_packages: {
        Row: {
          created_at: string
          currency_code: string
          delivery_days: number
          description: string | null
          features_json: NonNullable<Json>
          id: string
          is_active: boolean
          listing_id: string
          price_amount: number
          revisions: number
          sort_order: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency_code: string
          delivery_days: number
          description?: string | null
          features_json: NonNullable<Json>
          id?: string
          is_active: boolean
          listing_id: string
          price_amount: number
          revisions: number
          sort_order: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          currency_code?: string
          delivery_days?: number
          description?: string | null
          features_json?: NonNullable<Json>
          id?: string
          is_active?: boolean
          listing_id?: string
          price_amount?: number
          revisions?: number
          sort_order?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_listing_packages_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_listing_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          listing_id: string
          reason: string
          reporter_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          listing_id: string
          reason: string
          reporter_id: string
          status: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          listing_id?: string
          reason?: string
          reporter_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_listing_reports_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_listing_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_listing_videos: {
        Row: {
          created_at: string
          listing_id: string
          owner_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          listing_id: string
          owner_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          listing_id?: string
          owner_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_listing_videos_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_listing_videos_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_listing_videos_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "video_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_messages: {
        Row: {
          conversation_id: string
          created_at: string
          id: string
          message_text: string
          sender_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          conversation_id: string
          created_at?: string
          id?: string
          message_text: string
          sender_id: string
          status: string
          updated_at?: string
        }
        Update: {
          conversation_id?: string
          created_at?: string
          id?: string
          message_text?: string
          sender_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "marketplace_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_order_chat_links: {
        Row: {
          created_at: string
          linked_by: string
          order_id: string
          thread_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          linked_by: string
          order_id: string
          thread_id: string
        }
        Update: {
          created_at?: string
          linked_by?: string
          order_id?: string
          thread_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_order_chat_links_linked_by_fkey"
            columns: ["linked_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_chat_links_thread_id_fkey"
            columns: ["thread_id"]
            isOneToOne: false
            referencedRelation: "chat_threads"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_order_deliveries: {
        Row: {
          ai_disclosure: string
          created_at: string
          delivery_links_json: NonNullable<Json>
          delivery_note: string
          id: string
          order_id: string
          seller_id: string
          status: string
          version: number
        }
        ComputedFields: never
        Insert: {
          ai_disclosure: string
          created_at?: string
          delivery_links_json: NonNullable<Json>
          delivery_note: string
          id?: string
          order_id: string
          seller_id: string
          status: string
          version: number
        }
        Update: {
          ai_disclosure?: string
          created_at?: string
          delivery_links_json?: NonNullable<Json>
          delivery_note?: string
          id?: string
          order_id?: string
          seller_id?: string
          status?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_order_deliveries_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_order_delivery_files: {
        Row: {
          created_at: string
          delivery_id: string
          file_size_bytes: number
          id: string
          mime_type: string
          order_id: string
          original_name: string
          owner_id: string
          r2_object_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_id: string
          file_size_bytes: number
          id?: string
          mime_type: string
          order_id: string
          original_name: string
          owner_id: string
          r2_object_key: string
        }
        Update: {
          created_at?: string
          delivery_id?: string
          file_size_bytes?: number
          id?: string
          mime_type?: string
          order_id?: string
          original_name?: string
          owner_id?: string
          r2_object_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_order_delivery_files_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "marketplace_order_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_delivery_files_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_order_delivery_videos: {
        Row: {
          created_at: string
          delivery_id: string
          order_id: string
          owner_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_id: string
          order_id: string
          owner_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          delivery_id?: string
          order_id?: string
          owner_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_order_delivery_videos_delivery_id_fkey"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "marketplace_order_deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_delivery_videos_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_delivery_videos_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "video_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_order_event_receipts: {
        Row: {
          event_id: string
          event_type: string
          order_id: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          event_id: string
          event_type: string
          order_id: string
          received_at?: string
        }
        Update: {
          event_id?: string
          event_type?: string
          order_id?: string
          received_at?: string
        }
        Relationships: []
      }
      marketplace_order_reviews: {
        Row: {
          buyer_id: string
          communication_rating: number | null
          created_at: string
          id: string
          listing_id: string | null
          order_id: string
          quality_rating: number | null
          rating: number
          review_text: string
          seller_id: string
          status: string
          timeliness_rating: number | null
        }
        ComputedFields: never
        Insert: {
          buyer_id: string
          communication_rating?: number | null
          created_at?: string
          id?: string
          listing_id?: string | null
          order_id: string
          quality_rating?: number | null
          rating: number
          review_text: string
          seller_id: string
          status: string
          timeliness_rating?: number | null
        }
        Update: {
          buyer_id?: string
          communication_rating?: number | null
          created_at?: string
          id?: string
          listing_id?: string | null
          order_id?: string
          quality_rating?: number | null
          rating?: number
          review_text?: string
          seller_id?: string
          status?: string
          timeliness_rating?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_order_reviews_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_reviews_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_order_workflows: {
        Row: {
          buyer_id: string
          chat_thread_id: string | null
          created_at: string
          financial_status: string
          listing_id: string | null
          order_id: string
          order_type: string
          seller_id: string
          updated_at: string
          workflow_status: string
        }
        ComputedFields: never
        Insert: {
          buyer_id: string
          chat_thread_id?: string | null
          created_at?: string
          financial_status: string
          listing_id?: string | null
          order_id: string
          order_type: string
          seller_id: string
          updated_at?: string
          workflow_status: string
        }
        Update: {
          buyer_id?: string
          chat_thread_id?: string | null
          created_at?: string
          financial_status?: string
          listing_id?: string | null
          order_id?: string
          order_type?: string
          seller_id?: string
          updated_at?: string
          workflow_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_order_workflows_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_workflows_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_order_workflows_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_reviews: {
        Row: {
          created_at: string
          id: string
          listing_id: string
          purchase_reference: string
          rating: number
          review_text: string | null
          review_title: string | null
          reviewer_id: string
          seller_id: string
          seller_response: string | null
          seller_response_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          listing_id: string
          purchase_reference: string
          rating: number
          review_text?: string | null
          review_title?: string | null
          reviewer_id: string
          seller_id: string
          seller_response?: string | null
          seller_response_at?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          listing_id?: string
          purchase_reference?: string
          rating?: number
          review_text?: string | null
          review_title?: string | null
          reviewer_id?: string
          seller_id?: string
          seller_response?: string | null
          seller_response_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_reviews_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_reviews_reviewer_id_fkey"
            columns: ["reviewer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_reviews_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_trust_disclosures: {
        Row: {
          ai_disclosure: string
          content_kind: string
          content_purpose: string
          created_at: string
          id: string
          listing_id: string | null
          notes: string
          order_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_disclosure: string
          content_kind: string
          content_purpose: string
          created_at?: string
          id?: string
          listing_id?: string | null
          notes: string
          order_id?: string | null
          user_id: string
        }
        Update: {
          ai_disclosure?: string
          content_kind?: string
          content_purpose?: string
          created_at?: string
          id?: string
          listing_id?: string | null
          notes?: string
          order_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_trust_disclosures_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_trust_disclosures_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      marketplace_trust_scans: {
        Row: {
          content_hash: string | null
          created_at: string
          id: string
          listing_id: string | null
          model_name: string
          model_provider: string
          model_version: string | null
          order_id: string | null
          result_json: NonNullable<Json>
          score: number | null
          signal_type: string
          status: string
          subject_user_id: string
        }
        ComputedFields: never
        Insert: {
          content_hash?: string | null
          created_at?: string
          id?: string
          listing_id?: string | null
          model_name: string
          model_provider: string
          model_version?: string | null
          order_id?: string | null
          result_json: NonNullable<Json>
          score?: number | null
          signal_type: string
          status: string
          subject_user_id: string
        }
        Update: {
          content_hash?: string | null
          created_at?: string
          id?: string
          listing_id?: string | null
          model_name?: string
          model_provider?: string
          model_version?: string | null
          order_id?: string | null
          result_json?: NonNullable<Json>
          score?: number | null
          signal_type?: string
          status?: string
          subject_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "marketplace_trust_scans_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "marketplace_trust_scans_subject_user_id_fkey"
            columns: ["subject_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      media_deletion_queue: {
        Row: {
          attempts: number
          created_at: string
          id: number
          processed_at: string | null
          r2_object_key: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          id?: never
          processed_at?: string | null
          r2_object_key: string
          reason?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: never
          processed_at?: string | null
          r2_object_key?: string
          reason?: string
        }
        Relationships: []
      }
      membership_momo_payments: {
        Row: {
          activation_error: string | null
          completed_at: string | null
          created_at: string
          currency_code: string
          failure_reason: string | null
          gateway_fee: number
          gross_amount: number
          id: string
          idempotency_key: string
          next_poll_at: string
          payment_method: string
          phone: string
          plan_code: string
          plan_price: number
          provider: string
          provider_reference: string | null
          status: string
          topup_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          activation_error?: string | null
          completed_at?: string | null
          created_at?: string
          currency_code: string
          failure_reason?: string | null
          gateway_fee: number
          gross_amount: number
          id?: string
          idempotency_key: string
          next_poll_at?: string
          payment_method: string
          phone: string
          plan_code: string
          plan_price: number
          provider: string
          provider_reference?: string | null
          status?: string
          topup_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          activation_error?: string | null
          completed_at?: string | null
          created_at?: string
          currency_code?: string
          failure_reason?: string | null
          gateway_fee?: number
          gross_amount?: number
          id?: string
          idempotency_key?: string
          next_poll_at?: string
          payment_method?: string
          phone?: string
          plan_code?: string
          plan_price?: number
          provider?: string
          provider_reference?: string | null
          status?: string
          topup_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "membership_momo_payments_topup_id_fkey"
            columns: ["topup_id"]
            isOneToOne: false
            referencedRelation: "wallet_topups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "membership_momo_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      membership_plans: {
        Row: {
          code: string
          created_at: string
          currency_code: string
          duration_days: number
          id: string
          is_active: boolean
          name: string
          price_amount: number
          tier: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          currency_code: string
          duration_days: number
          id?: string
          is_active?: boolean
          name: string
          price_amount: number
          tier: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          currency_code?: string
          duration_days?: number
          id?: string
          is_active?: boolean
          name?: string
          price_amount?: number
          tier?: string
          updated_at?: string
        }
        Relationships: []
      }
      moderation_events: {
        Row: {
          action: string
          actor_id: string | null
          actor_role: string | null
          created_at: string
          evidence_urls: string[] | null
          expires_at: string | null
          id: string
          ip_address: unknown
          new_state: string | null
          previous_state: string | null
          reason: string | null
          suspension_duration_hours: number | null
          target_user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_role?: string | null
          created_at?: string
          evidence_urls?: string[] | null
          expires_at?: string | null
          id?: string
          ip_address?: unknown
          new_state?: string | null
          previous_state?: string | null
          reason?: string | null
          suspension_duration_hours?: number | null
          target_user_id: string
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_role?: string | null
          created_at?: string
          evidence_urls?: string[] | null
          expires_at?: string | null
          id?: string
          ip_address?: unknown
          new_state?: string | null
          previous_state?: string | null
          reason?: string | null
          suspension_duration_hours?: number | null
          target_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "moderation_events_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_deliveries: {
        Row: {
          attempt_count: number
          created_at: string
          delivered_at: string | null
          device_id: string
          error_code: string | null
          error_message: string | null
          id: string
          last_attempt_at: string | null
          notification_id: string
          provider_message_id: string | null
          scheduled_at: string
          sent_at: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempt_count: number
          created_at?: string
          delivered_at?: string | null
          device_id: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          last_attempt_at?: string | null
          notification_id: string
          provider_message_id?: string | null
          scheduled_at: string
          sent_at?: string | null
          status: string
          updated_at?: string
        }
        Update: {
          attempt_count?: number
          created_at?: string
          delivered_at?: string | null
          device_id?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          last_attempt_at?: string | null
          notification_id?: string
          provider_message_id?: string | null
          scheduled_at?: string
          sent_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_deliveries_device_id_fkey"
            columns: ["device_id"]
            isOneToOne: false
            referencedRelation: "notification_devices"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_deliveries_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_devices: {
        Row: {
          auth_key: string | null
          created_at: string
          device_label: string | null
          device_token: string | null
          id: string
          is_active: boolean
          last_seen_at: string | null
          p256dh_key: string | null
          platform: string
          provider: string
          push_endpoint: string | null
          revoked_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth_key?: string | null
          created_at?: string
          device_label?: string | null
          device_token?: string | null
          id?: string
          is_active: boolean
          last_seen_at?: string | null
          p256dh_key?: string | null
          platform: string
          provider: string
          push_endpoint?: string | null
          revoked_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          auth_key?: string | null
          created_at?: string
          device_label?: string | null
          device_token?: string | null
          id?: string
          is_active?: boolean
          last_seen_at?: string | null
          p256dh_key?: string | null
          platform?: string
          provider?: string
          push_endpoint?: string | null
          revoked_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_devices_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          comment_notifications_enabled: boolean
          email_enabled: boolean
          follower_notifications_enabled: boolean
          friend_notifications_enabled: boolean
          marketing_notifications_enabled: boolean
          order_notifications_enabled: boolean
          push_enabled: boolean
          sms_enabled: boolean
          social_notifications_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          comment_notifications_enabled: boolean
          email_enabled: boolean
          follower_notifications_enabled: boolean
          friend_notifications_enabled: boolean
          marketing_notifications_enabled: boolean
          order_notifications_enabled: boolean
          push_enabled: boolean
          sms_enabled: boolean
          social_notifications_enabled: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          comment_notifications_enabled?: boolean
          email_enabled?: boolean
          follower_notifications_enabled?: boolean
          friend_notifications_enabled?: boolean
          marketing_notifications_enabled?: boolean
          order_notifications_enabled?: boolean
          push_enabled?: boolean
          sms_enabled?: boolean
          social_notifications_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          actor_id: string | null
          body: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          id: string
          is_read: boolean
          link_url: string | null
          notification_type: string
          read_at: string | null
          recipient_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read: boolean
          link_url?: string | null
          notification_type: string
          read_at?: string | null
          recipient_id: string
          title: string
        }
        Update: {
          actor_id?: string | null
          body?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          id?: string
          is_read?: boolean
          link_url?: string | null
          notification_type?: string
          read_at?: string | null
          recipient_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      order_disputes: {
        Row: {
          created_at: string | null
          escalated_at: string | null
          escalated_to: string | null
          evidence_deadline_at: string | null
          id: string
          order_id: string
          order_type: string
          outcome: string | null
          outcome_amount: number | null
          raised_by: string
          reason: string
          resolved_at: string | null
          resolved_by: string | null
          sla_resolve_by: string | null
          sla_respond_by: string | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          escalated_at?: string | null
          escalated_to?: string | null
          evidence_deadline_at?: string | null
          id?: string
          order_id: string
          order_type: string
          outcome?: string | null
          outcome_amount?: number | null
          raised_by: string
          reason: string
          resolved_at?: string | null
          resolved_by?: string | null
          sla_resolve_by?: string | null
          sla_respond_by?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string | null
          escalated_at?: string | null
          escalated_to?: string | null
          evidence_deadline_at?: string | null
          id?: string
          order_id?: string
          order_type?: string
          outcome?: string | null
          outcome_amount?: number | null
          raised_by?: string
          reason?: string
          resolved_at?: string | null
          resolved_by?: string | null
          sla_resolve_by?: string | null
          sla_respond_by?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_disputes_escalated_to_fkey"
            columns: ["escalated_to"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_disputes_raised_by_fkey"
            columns: ["raised_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_disputes_resolved_by_fkey"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          amount: number
          auto_release_deadline_at: string | null
          buyer_confirmed_received: boolean
          buyer_confirmed_received_at: string | null
          buyer_id: string
          buyer_note: string | null
          buyer_reviewed_proof: boolean
          currency_code: string | null
          delivery_method: string | null
          delivery_proof_verified: boolean
          delivery_verified_at: string | null
          dispute_hold: boolean
          escrow_created_at: string
          escrow_status: string
          estimated_delivery_at: string | null
          fee_fixed: number
          fee_pct: number
          id: string
          inspection_window_hours: number | null
          listing_id: string
          order_status: string | null
          order_type: string
          payment_method: string | null
          payment_phone: string | null
          photo_proof_hash: string | null
          photo_proof_url: string | null
          platform_fee: number | null
          seller_confirmed_delivered: boolean
          seller_confirmed_delivered_at: string | null
          seller_id: string
          service_id: string | null
          service_package_id: string | null
          shipping_address: string | null
          shipping_city: string | null
          shipping_country: string | null
          shipping_region: string | null
          total_amount: number | null
          tracking_number: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          auto_release_deadline_at?: string | null
          buyer_confirmed_received?: boolean
          buyer_confirmed_received_at?: string | null
          buyer_id: string
          buyer_note?: string | null
          buyer_reviewed_proof?: boolean
          currency_code?: string | null
          delivery_method?: string | null
          delivery_proof_verified?: boolean
          delivery_verified_at?: string | null
          dispute_hold?: boolean
          escrow_created_at?: string
          escrow_status?: string
          estimated_delivery_at?: string | null
          fee_fixed?: number
          fee_pct: number
          id?: string
          inspection_window_hours?: number | null
          listing_id: string
          order_status?: never
          order_type?: string
          payment_method?: string | null
          payment_phone?: string | null
          photo_proof_hash?: string | null
          photo_proof_url?: string | null
          platform_fee?: number | null
          seller_confirmed_delivered?: boolean
          seller_confirmed_delivered_at?: string | null
          seller_id: string
          service_id?: string | null
          service_package_id?: string | null
          shipping_address?: string | null
          shipping_city?: string | null
          shipping_country?: string | null
          shipping_region?: string | null
          total_amount?: number | null
          tracking_number?: string | null
          updated_at?: string
        }
        Update: {
          amount?: number
          auto_release_deadline_at?: string | null
          buyer_confirmed_received?: boolean
          buyer_confirmed_received_at?: string | null
          buyer_id?: string
          buyer_note?: string | null
          buyer_reviewed_proof?: boolean
          currency_code?: string | null
          delivery_method?: string | null
          delivery_proof_verified?: boolean
          delivery_verified_at?: string | null
          dispute_hold?: boolean
          escrow_created_at?: string
          escrow_status?: string
          estimated_delivery_at?: string | null
          fee_fixed?: number
          fee_pct?: number
          id?: string
          inspection_window_hours?: number | null
          listing_id?: string
          order_status?: never
          order_type?: string
          payment_method?: string | null
          payment_phone?: string | null
          photo_proof_hash?: string | null
          photo_proof_url?: string | null
          platform_fee?: number | null
          seller_confirmed_delivered?: boolean
          seller_confirmed_delivered_at?: string | null
          seller_id?: string
          service_id?: string | null
          service_package_id?: string | null
          shipping_address?: string | null
          shipping_city?: string | null
          shipping_country?: string | null
          shipping_region?: string | null
          total_amount?: number | null
          tracking_number?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_listing_id_fkey"
            columns: ["listing_id"]
            isOneToOne: false
            referencedRelation: "listings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      outbound_notification_spool: {
        Row: {
          created_at: string
          destination_address: string | null
          dispatch_status: string
          id: string
          message_payload: string | null
          notification_channel: string
          retry_attempts: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          destination_address?: string | null
          dispatch_status?: string
          id?: string
          message_payload?: string | null
          notification_channel: string
          retry_attempts?: number
          user_id?: string | null
        }
        Update: {
          created_at?: string
          destination_address?: string | null
          dispatch_status?: string
          id?: string
          message_payload?: string | null
          notification_channel?: string
          retry_attempts?: number
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "outbound_notification_spool_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_methods: {
        Row: {
          admin_only: boolean
          display_label: string
          icon: string | null
          id: string
          is_active: boolean | null
          method_name: string
        }
        ComputedFields: never
        Insert: {
          admin_only?: boolean
          display_label: string
          icon?: string | null
          id?: string
          is_active?: boolean | null
          method_name: string
        }
        Update: {
          admin_only?: boolean
          display_label?: string
          icon?: string | null
          id?: string
          is_active?: boolean | null
          method_name?: string
        }
        Relationships: []
      }
      platform_api_vault: {
        Row: {
          created_at: string
          environment: string
          id: string
          key_name: string
          provider_id: string
          secret_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          environment: string
          id?: string
          key_name: string
          provider_id: string
          secret_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          environment?: string
          id?: string
          key_name?: string
          provider_id?: string
          secret_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_api_vault_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: false
            referencedRelation: "system_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_payment_adapter_configs: {
        Row: {
          config: NonNullable<Json>
          id: string
          provider_id: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          config: NonNullable<Json>
          id?: string
          provider_id: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          config?: NonNullable<Json>
          id?: string
          provider_id?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "platform_payment_adapter_configs_provider_id_fkey"
            columns: ["provider_id"]
            isOneToOne: true
            referencedRelation: "system_providers"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_tickets: {
        Row: {
          assigned_agent_id: string | null
          associated_order_id: string | null
          category_id: string
          created_at: string
          id: string
          status: string
          subject: string
          updated_at: string
          user_country: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          assigned_agent_id?: string | null
          associated_order_id?: string | null
          category_id: string
          created_at?: string
          id?: string
          status?: string
          subject: string
          updated_at?: string
          user_country?: string
          user_id: string
        }
        Update: {
          assigned_agent_id?: string | null
          associated_order_id?: string | null
          category_id?: string
          created_at?: string
          id?: string
          status?: string
          subject?: string
          updated_at?: string
          user_country?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_tickets_assigned_agent_id_fkey"
            columns: ["assigned_agent_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_tickets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "ticket_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "platform_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      post_attachments: {
        Row: {
          created_at: string
          file_size_bytes: number
          id: string
          mime_type: string
          original_name: string
          owner_id: string
          post_id: string
          r2_object_key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          file_size_bytes: number
          id?: string
          mime_type: string
          original_name: string
          owner_id: string
          post_id: string
          r2_object_key: string
        }
        Update: {
          created_at?: string
          file_size_bytes?: number
          id?: string
          mime_type?: string
          original_name?: string
          owner_id?: string
          post_id?: string
          r2_object_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_attachments_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_attachments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_bookmarks: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_bookmarks_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_bookmarks_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      post_comments: {
        Row: {
          author_id: string
          content: string
          created_at: string
          deleted_at: string | null
          id: string
          parent_comment_id: string | null
          post_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          content: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          parent_comment_id?: string | null
          post_id: string
          status: string
          updated_at?: string
        }
        Update: {
          author_id?: string
          content?: string
          created_at?: string
          deleted_at?: string | null
          id?: string
          parent_comment_id?: string | null
          post_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_comments_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_comments_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_engagement_events: {
        Row: {
          completed: boolean
          created_at: string
          dwell_ms: number
          event_type: string
          id: string
          post_id: string
          source: string
          user_id: string
          watch_ms: number
        }
        ComputedFields: never
        Insert: {
          completed: boolean
          created_at?: string
          dwell_ms: number
          event_type: string
          id?: string
          post_id: string
          source: string
          user_id: string
          watch_ms: number
        }
        Update: {
          completed?: boolean
          created_at?: string
          dwell_ms?: number
          event_type?: string
          id?: string
          post_id?: string
          source?: string
          user_id?: string
          watch_ms?: number
        }
        Relationships: [
          {
            foreignKeyName: "post_engagement_events_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_engagement_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      post_hashtags: {
        Row: {
          created_at: string
          hashtag_id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hashtag_id: string
          post_id: string
        }
        Update: {
          created_at?: string
          hashtag_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_hashtags_hashtag_id_fkey"
            columns: ["hashtag_id"]
            isOneToOne: false
            referencedRelation: "hashtags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_hashtags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_media: {
        Row: {
          alt_text: string | null
          created_at: string
          duration_seconds: number | null
          file_size_bytes: number | null
          height: number | null
          id: string
          media_type: string
          mime_type: string
          position: number
          post_id: string
          r2_object_key: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          alt_text?: string | null
          created_at?: string
          duration_seconds?: number | null
          file_size_bytes?: number | null
          height?: number | null
          id?: string
          media_type: string
          mime_type: string
          position: number
          post_id: string
          r2_object_key: string
          width?: number | null
        }
        Update: {
          alt_text?: string | null
          created_at?: string
          duration_seconds?: number | null
          file_size_bytes?: number | null
          height?: number | null
          id?: string
          media_type?: string
          mime_type?: string
          position?: number
          post_id?: string
          r2_object_key?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "post_media_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_mentions: {
        Row: {
          created_at: string
          id: string
          mentioned_user_id: string
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          mentioned_user_id: string
          post_id: string
        }
        Update: {
          created_at?: string
          id?: string
          mentioned_user_id?: string
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_mentions_mentioned_user_id_fkey"
            columns: ["mentioned_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_mentions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      post_reactions: {
        Row: {
          created_at: string
          post_id: string
          reaction_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          reaction_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          reaction_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_reactions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_reactions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      post_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          moderator_id: string | null
          moderator_note: string | null
          post_id: string
          reason: string
          reporter_id: string
          reviewed_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          moderator_id?: string | null
          moderator_note?: string | null
          post_id: string
          reason: string
          reporter_id: string
          reviewed_at?: string | null
          status: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          moderator_id?: string | null
          moderator_note?: string | null
          post_id?: string
          reason?: string
          reporter_id?: string
          reviewed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_reports_moderator_id_fkey"
            columns: ["moderator_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_reports_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      post_saved_folder_items: {
        Row: {
          created_at: string
          folder_id: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          folder_id: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          folder_id?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_saved_folder_items_folder_id_fkey"
            columns: ["folder_id"]
            isOneToOne: false
            referencedRelation: "post_saved_folders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_saved_folder_items_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_saved_folder_items_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      post_saved_folders: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_saved_folders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      post_shares: {
        Row: {
          created_at: string
          id: string
          post_id: string
          share_message: string | null
          user_id: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          share_message?: string | null
          user_id: string
          visibility: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          share_message?: string | null
          user_id?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_shares_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_shares_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      post_tagged_users: {
        Row: {
          created_at: string
          id: string
          post_id: string
          tagged_by_user_id: string
          tagged_user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          tagged_by_user_id: string
          tagged_user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          tagged_by_user_id?: string
          tagged_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_tagged_users_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_tagged_users_tagged_by_user_id_fkey"
            columns: ["tagged_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_tagged_users_tagged_user_id_fkey"
            columns: ["tagged_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          author_id: string
          background_id: string | null
          comments_enabled: boolean
          content: string | null
          created_at: string
          deleted_at: string | null
          feeling: string | null
          feeling_emoji: string | null
          feeling_kind: string | null
          id: string
          post_type: string
          published_at: string | null
          status: string
          updated_at: string
          visibility: string
        }
        ComputedFields: never
        Insert: {
          author_id: string
          background_id?: string | null
          comments_enabled: boolean
          content?: string | null
          created_at?: string
          deleted_at?: string | null
          feeling?: string | null
          feeling_emoji?: string | null
          feeling_kind?: string | null
          id?: string
          post_type: string
          published_at?: string | null
          status: string
          updated_at?: string
          visibility: string
        }
        Update: {
          author_id?: string
          background_id?: string | null
          comments_enabled?: boolean
          content?: string | null
          created_at?: string
          deleted_at?: string | null
          feeling?: string | null
          feeling_emoji?: string | null
          feeling_kind?: string | null
          id?: string
          post_type?: string
          published_at?: string | null
          status?: string
          updated_at?: string
          visibility?: string
        }
        Relationships: [
          {
            foreignKeyName: "posts_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      privacy_acceptances: {
        Row: {
          accepted_at: string
          doc_slug: string
          doc_version: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          doc_slug: string
          doc_version: string
          user_id: string
        }
        Update: {
          accepted_at?: string
          doc_slug?: string
          doc_version?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "privacy_acceptances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_log: {
        Row: {
          action: string
          attempts: number
          user_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          action: string
          attempts?: number
          user_id: string
          window_start: string
        }
        Update: {
          action?: string
          attempts?: number
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      rate_limits: {
        Row: {
          count: number
          key: string
          window_start: number
        }
        ComputedFields: never
        Insert: {
          count: number
          key: string
          window_start: number
        }
        Update: {
          count?: number
          key?: string
          window_start?: number
        }
        Relationships: []
      }
      reconciliation_discrepancies: {
        Row: {
          batch_id: string
          category: string
          created_at: string
          gateway_amount: number | null
          id: string
          internal_amount: number | null
          notes: string | null
          operator_reference: string | null
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          category: string
          created_at?: string
          gateway_amount?: number | null
          id?: string
          internal_amount?: number | null
          notes?: string | null
          operator_reference?: string | null
        }
        Update: {
          batch_id?: string
          category?: string
          created_at?: string
          gateway_amount?: number | null
          id?: string
          internal_amount?: number | null
          notes?: string | null
          operator_reference?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reconciliation_discrepancies_batch_id_fkey"
            columns: ["batch_id"]
            isOneToOne: false
            referencedRelation: "gateway_reconciliation_batches"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          bonus_paid: boolean
          bonus_paid_at: string | null
          bypass_hold_released_at: string | null
          created_at: string
          id: string
          instant_bypass: boolean
          locked_points: number
          paid_points: number
          points: number
          referred_id: string
          referred_subscribed_at: string | null
          referrer_id: string
          referrer_subscribed_at: string | null
          status: string
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          bonus_paid?: boolean
          bonus_paid_at?: string | null
          bypass_hold_released_at?: string | null
          created_at?: string
          id?: string
          instant_bypass?: boolean
          locked_points?: number
          paid_points?: number
          points?: number
          referred_id: string
          referred_subscribed_at?: string | null
          referrer_id: string
          referrer_subscribed_at?: string | null
          status?: string
          transaction_id?: string | null
        }
        Update: {
          bonus_paid?: boolean
          bonus_paid_at?: string | null
          bypass_hold_released_at?: string | null
          created_at?: string
          id?: string
          instant_bypass?: boolean
          locked_points?: number
          paid_points?: number
          points?: number
          referred_id?: string
          referred_subscribed_at?: string | null
          referrer_id?: string
          referrer_subscribed_at?: string | null
          status?: string
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referrals_referrer_id_fkey"
            columns: ["referrer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      regional_market_configurations: {
        Row: {
          base_marketplace_fee_pct: number
          country_iso: string
          currency_code: string
          fee_fixed_base: number
          fee_fixed_premium: number
          is_operational: boolean | null
          premium_subscriber_fee_pct: number
          updated_at: string | null
          withdrawal_fee_pct: number
        }
        ComputedFields: never
        Insert: {
          base_marketplace_fee_pct?: number
          country_iso: string
          currency_code: string
          fee_fixed_base?: number
          fee_fixed_premium?: number
          is_operational?: boolean | null
          premium_subscriber_fee_pct?: number
          updated_at?: string | null
          withdrawal_fee_pct?: number
        }
        Update: {
          base_marketplace_fee_pct?: number
          country_iso?: string
          currency_code?: string
          fee_fixed_base?: number
          fee_fixed_premium?: number
          is_operational?: boolean | null
          premium_subscriber_fee_pct?: number
          updated_at?: string | null
          withdrawal_fee_pct?: number
        }
        Relationships: [
          {
            foreignKeyName: "regional_market_configurations_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
        ]
      }
      reversal_events: {
        Row: {
          amount: number
          created_at: string
          currency_code: string
          gateway_reference: string | null
          handled_by: string | null
          handling_status: string
          id: string
          original_ledger_id: string
          raw_payload: Json | null
          reason: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency_code: string
          gateway_reference?: string | null
          handled_by?: string | null
          handling_status?: string
          id?: string
          original_ledger_id: string
          raw_payload?: Json | null
          reason?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency_code?: string
          gateway_reference?: string | null
          handled_by?: string | null
          handling_status?: string
          id?: string
          original_ledger_id?: string
          raw_payload?: Json | null
          reason?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reversal_events_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "reversal_events_handled_by_fkey"
            columns: ["handled_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reversal_events_original_ledger_id_fkey"
            columns: ["original_ledger_id"]
            isOneToOne: false
            referencedRelation: "transactional_ledger"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reversal_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      saved_searches: {
        Row: {
          created_at: string
          filters_json: Json | null
          id: string
          name: string
          search_query: string
          search_type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          filters_json?: Json | null
          id?: string
          name: string
          search_query: string
          search_type: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          filters_json?: Json | null
          id?: string
          name?: string
          search_query?: string
          search_type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_searches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_deadline_changes: {
        Row: {
          applied_at: string | null
          buyer_approved_at: string | null
          created_at: string
          id: string
          old_deadline_at: string
          proposed_deadline_at: string
          requested_by: string
          seller_approved_at: string | null
          service_order_id: string
        }
        ComputedFields: never
        Insert: {
          applied_at?: string | null
          buyer_approved_at?: string | null
          created_at?: string
          id?: string
          old_deadline_at: string
          proposed_deadline_at: string
          requested_by: string
          seller_approved_at?: string | null
          service_order_id: string
        }
        Update: {
          applied_at?: string | null
          buyer_approved_at?: string | null
          created_at?: string
          id?: string
          old_deadline_at?: string
          proposed_deadline_at?: string
          requested_by?: string
          seller_approved_at?: string | null
          service_order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_order_deadline_changes_requested_by_fkey"
            columns: ["requested_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_order_deadline_changes_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      service_order_milestones: {
        Row: {
          accepted_at: string | null
          amount: number
          created_at: string
          delivery_file_url: string | null
          delivery_note: string | null
          description: string | null
          due_at: string | null
          fee_allocated: number
          id: string
          refunded_at: string | null
          released_at: string | null
          sequence_no: number
          service_order_id: string
          status: string
          submitted_at: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          amount: number
          created_at?: string
          delivery_file_url?: string | null
          delivery_note?: string | null
          description?: string | null
          due_at?: string | null
          fee_allocated?: number
          id?: string
          refunded_at?: string | null
          released_at?: string | null
          sequence_no: number
          service_order_id: string
          status?: string
          submitted_at?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          amount?: number
          created_at?: string
          delivery_file_url?: string | null
          delivery_note?: string | null
          description?: string | null
          due_at?: string | null
          fee_allocated?: number
          id?: string
          refunded_at?: string | null
          released_at?: string | null
          sequence_no?: number
          service_order_id?: string
          status?: string
          submitted_at?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_order_milestones_service_order_id_fkey"
            columns: ["service_order_id"]
            isOneToOne: false
            referencedRelation: "service_orders"
            referencedColumns: ["id"]
          },
        ]
      }
      service_orders: {
        Row: {
          amount: number
          auto_release_deadline_at: string | null
          buyer_confirmed_received: boolean
          buyer_confirmed_received_at: string | null
          buyer_id: string
          confirmed_delivery_at: string | null
          created_at: string
          currency_code: string
          delivered_at: string | null
          delivery_file_url: string | null
          delivery_note: string | null
          dispute_hold: boolean
          escrow_status: string
          fee_earned: number
          fee_fixed: number
          fee_pct: number
          id: string
          last_revision_note: string | null
          original_delivery_at: string | null
          package_id: string | null
          payment_method: string | null
          payment_reference: string | null
          platform_fee: number
          proposed_delivery_at: string | null
          refunded_amount: number
          refunded_at: string | null
          released_amount: number
          requirements: string
          revision_count: number
          seller_accepted_at: string | null
          seller_id: string
          service_id: string
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          auto_release_deadline_at?: string | null
          buyer_confirmed_received?: boolean
          buyer_confirmed_received_at?: string | null
          buyer_id: string
          confirmed_delivery_at?: string | null
          created_at?: string
          currency_code?: string
          delivered_at?: string | null
          delivery_file_url?: string | null
          delivery_note?: string | null
          dispute_hold?: boolean
          escrow_status?: string
          fee_earned?: number
          fee_fixed?: number
          fee_pct?: number
          id?: string
          last_revision_note?: string | null
          original_delivery_at?: string | null
          package_id?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          platform_fee?: number
          proposed_delivery_at?: string | null
          refunded_amount?: number
          refunded_at?: string | null
          released_amount?: number
          requirements: string
          revision_count?: number
          seller_accepted_at?: string | null
          seller_id: string
          service_id: string
          total_amount: number
          updated_at?: string
        }
        Update: {
          amount?: number
          auto_release_deadline_at?: string | null
          buyer_confirmed_received?: boolean
          buyer_confirmed_received_at?: string | null
          buyer_id?: string
          confirmed_delivery_at?: string | null
          created_at?: string
          currency_code?: string
          delivered_at?: string | null
          delivery_file_url?: string | null
          delivery_note?: string | null
          dispute_hold?: boolean
          escrow_status?: string
          fee_earned?: number
          fee_fixed?: number
          fee_pct?: number
          id?: string
          last_revision_note?: string | null
          original_delivery_at?: string | null
          package_id?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          platform_fee?: number
          proposed_delivery_at?: string | null
          refunded_amount?: number
          refunded_at?: string | null
          released_amount?: number
          requirements?: string
          revision_count?: number
          seller_accepted_at?: string | null
          seller_id?: string
          service_id?: string
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "service_orders_buyer_id_fkey"
            columns: ["buyer_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "service_orders_seller_id_fkey"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by: string | null
          appointment_status: string
          created_at: string
          department: string | null
          email: string
          expires_at: string
          id: string
          invite_token: string
          invited_by: string | null
          official_title: string | null
          permissions: Json | null
          removed_at: string | null
          removed_by: string | null
          role: string
          status: string
          supervisor_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by?: string | null
          appointment_status?: string
          created_at?: string
          department?: string | null
          email: string
          expires_at?: string
          id?: string
          invite_token?: string
          invited_by?: string | null
          official_title?: string | null
          permissions?: Json | null
          removed_at?: string | null
          removed_by?: string | null
          role: string
          status?: string
          supervisor_id?: string | null
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: string | null
          appointment_status?: string
          created_at?: string
          department?: string | null
          email?: string
          expires_at?: string
          id?: string
          invite_token?: string
          invited_by?: string | null
          official_title?: string | null
          permissions?: Json | null
          removed_at?: string | null
          removed_by?: string | null
          role?: string
          status?: string
          supervisor_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_invitations_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_invitations_invited_by_fkey"
            columns: ["invited_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_invitations_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_invitations_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_permissions: {
        Row: {
          granted_at: string
          granted_by: string | null
          permission: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          granted_at: string
          granted_by?: string | null
          permission: string
          user_id: string
        }
        Update: {
          granted_at?: string
          granted_by?: string | null
          permission?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_permissions_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_permissions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_task_updates: {
        Row: {
          attachment_url: string | null
          author_user_id: string
          body: string | null
          created_at: string
          id: string
          task_id: string
          update_type: string
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          author_user_id: string
          body?: string | null
          created_at?: string
          id?: string
          task_id: string
          update_type: string
        }
        Update: {
          attachment_url?: string | null
          author_user_id?: string
          body?: string | null
          created_at?: string
          id?: string
          task_id?: string
          update_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_task_updates_author_user_id_fkey"
            columns: ["author_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_task_updates_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "staff_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_tasks: {
        Row: {
          assigned_to_user_id: string
          completed_at: string | null
          created_at: string
          created_by_user_id: string
          description: string
          due_at: string | null
          id: string
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to_user_id: string
          completed_at?: string | null
          created_at?: string
          created_by_user_id: string
          description: string
          due_at?: string | null
          id?: string
          status: string
          title: string
          updated_at?: string
        }
        Update: {
          assigned_to_user_id?: string
          completed_at?: string | null
          created_at?: string
          created_by_user_id?: string
          description?: string
          due_at?: string | null
          id?: string
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_tasks_assigned_to_user_id_fkey"
            columns: ["assigned_to_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_tasks_created_by_user_id_fkey"
            columns: ["created_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_workspace_members: {
        Row: {
          created_at: string
          is_active: boolean
          updated_at: string
          user_id: string
          workspace_role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          is_active: boolean
          updated_at?: string
          user_id: string
          workspace_role: string
        }
        Update: {
          created_at?: string
          is_active?: boolean
          updated_at?: string
          user_id?: string
          workspace_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_workspace_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriber_monthly_boost_claims: {
        Row: {
          boost_id: string
          claim_month: string
          created_at: string
          duration_hours: number
          expires_at: string
          id: string
          listing_id: string
          membership_id: string
          starts_at: string
          tier_code: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          boost_id: string
          claim_month: string
          created_at?: string
          duration_hours?: number
          expires_at: string
          id?: string
          listing_id: string
          membership_id: string
          starts_at: string
          tier_code?: string
          user_id: string
        }
        Update: {
          boost_id?: string
          claim_month?: string
          created_at?: string
          duration_hours?: number
          expires_at?: string
          id?: string
          listing_id?: string
          membership_id?: string
          starts_at?: string
          tier_code?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscriber_monthly_boost_claims_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "user_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscriber_monthly_boost_claims_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          membership_id: string | null
          payload: NonNullable<Json>
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          membership_id?: string | null
          payload?: NonNullable<Json>
          user_id: string
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          membership_id?: string | null
          payload?: NonNullable<Json>
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_events_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "user_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      subscription_payments: {
        Row: {
          amount: number
          created_at: string
          currency_code: string
          id: string
          idempotency_key: string
          membership_id: string | null
          plan_id: string | null
          status: string
          transaction_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          currency_code: string
          id?: string
          idempotency_key: string
          membership_id?: string | null
          plan_id?: string | null
          status?: string
          transaction_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          currency_code?: string
          id?: string
          idempotency_key?: string
          membership_id?: string | null
          plan_id?: string | null
          status?: string
          transaction_id?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "subscription_payments_membership_id_fkey"
            columns: ["membership_id"]
            isOneToOne: false
            referencedRelation: "user_memberships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "membership_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "subscription_payments_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_messages: {
        Row: {
          created_at: string
          id: string
          is_internal_note: boolean
          message_text: string
          sender_type: string
          sender_user_id: string | null
          status: string
          support_agent_ref: string | null
          ticket_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_internal_note: boolean
          message_text: string
          sender_type: string
          sender_user_id?: string | null
          status: string
          support_agent_ref?: string | null
          ticket_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_internal_note?: boolean
          message_text?: string
          sender_type?: string
          sender_user_id?: string | null
          status?: string
          support_agent_ref?: string | null
          ticket_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_messages_sender_user_id_fkey"
            columns: ["sender_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      support_ticket_staff_reads: {
        Row: {
          last_read_at: string
          ticket_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          last_read_at: string
          ticket_id: string
          user_id: string
        }
        Update: {
          last_read_at?: string
          ticket_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "support_ticket_staff_reads_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "support_tickets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_ticket_staff_reads_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      support_tickets: {
        Row: {
          assigned_agent_ref: string | null
          assigned_by_user_id: string | null
          assigned_to_user_id: string | null
          category: string
          closed_at: string | null
          created_at: string
          description: string
          id: string
          last_message_at: string | null
          priority: string
          queue_type: string
          resolved_at: string | null
          status: string
          subject: string
          support_last_read_at: string | null
          ticket_number: string
          updated_at: string
          user_id: string
          user_last_read_at: string | null
        }
        ComputedFields: never
        Insert: {
          assigned_agent_ref?: string | null
          assigned_by_user_id?: string | null
          assigned_to_user_id?: string | null
          category: string
          closed_at?: string | null
          created_at?: string
          description: string
          id?: string
          last_message_at?: string | null
          priority: string
          queue_type: string
          resolved_at?: string | null
          status: string
          subject: string
          support_last_read_at?: string | null
          ticket_number: string
          updated_at?: string
          user_id: string
          user_last_read_at?: string | null
        }
        Update: {
          assigned_agent_ref?: string | null
          assigned_by_user_id?: string | null
          assigned_to_user_id?: string | null
          category?: string
          closed_at?: string | null
          created_at?: string
          description?: string
          id?: string
          last_message_at?: string | null
          priority?: string
          queue_type?: string
          resolved_at?: string | null
          status?: string
          subject?: string
          support_last_read_at?: string | null
          ticket_number?: string
          updated_at?: string
          user_id?: string
          user_last_read_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_tickets_assigned_by_user_id_fkey"
            columns: ["assigned_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_assigned_to_user_id_fkey"
            columns: ["assigned_to_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "support_tickets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      supported_countries: {
        Row: {
          code: string | null
          country_iso: string
          created_at: string
          currency_code: string
          currency_value_in_xaf: number
          enabled_methods: string[]
          flag_emoji: string | null
          is_active: boolean
          name: string
          phone_prefix: string
          regions: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code?: never
          country_iso: string
          created_at?: string
          currency_code: string
          currency_value_in_xaf?: number
          enabled_methods?: string[]
          flag_emoji?: string | null
          is_active?: boolean
          name: string
          phone_prefix: string
          regions?: string[]
          updated_at?: string
        }
        Update: {
          code?: never
          country_iso?: string
          created_at?: string
          currency_code?: string
          currency_value_in_xaf?: number
          enabled_methods?: string[]
          flag_emoji?: string | null
          is_active?: boolean
          name?: string
          phone_prefix?: string
          regions?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "supported_countries_country_iso_fkey"
            columns: ["country_iso"]
            isOneToOne: true
            referencedRelation: "regional_market_configurations"
            referencedColumns: ["country_iso"]
          },
        ]
      }
      sync_outbox: {
        Row: {
          attempt_count: number
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          idempotency_key: string
          last_error: string | null
          next_attempt_at: string
          operation: string
          payload: NonNullable<Json>
          processed_at: string | null
          status: string
          target: string
        }
        ComputedFields: never
        Insert: {
          attempt_count?: number
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          idempotency_key: string
          last_error?: string | null
          next_attempt_at?: string
          operation: string
          payload: NonNullable<Json>
          processed_at?: string | null
          status?: string
          target?: string
        }
        Update: {
          attempt_count?: number
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          idempotency_key?: string
          last_error?: string | null
          next_attempt_at?: string
          operation?: string
          payload?: NonNullable<Json>
          processed_at?: string | null
          status?: string
          target?: string
        }
        Relationships: []
      }
      system_gains: {
        Row: {
          amount_earned: number
          currency_code: string
          id: string
          processed_at: string | null
          source_id: string
          source_type: string
        }
        ComputedFields: never
        Insert: {
          amount_earned?: number
          currency_code?: string
          id?: string
          processed_at?: string | null
          source_id: string
          source_type: string
        }
        Update: {
          amount_earned?: number
          currency_code?: string
          id?: string
          processed_at?: string | null
          source_id?: string
          source_type?: string
        }
        Relationships: []
      }
      system_providers: {
        Row: {
          display_name: string | null
          id: string
          is_active: boolean | null
          priority: number
          provider_name: string
          provider_type: string
          supported_countries: string[] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          display_name?: string | null
          id?: string
          is_active?: boolean | null
          priority?: number
          provider_name: string
          provider_type: string
          supported_countries?: string[] | null
          updated_at?: string | null
        }
        Update: {
          display_name?: string | null
          id?: string
          is_active?: boolean | null
          priority?: number
          provider_name?: string
          provider_type?: string
          supported_countries?: string[] | null
          updated_at?: string | null
        }
        Relationships: []
      }
      system_withdrawals: {
        Row: {
          admin_id: string
          amount: number
          created_at: string | null
          destination_gateway: string
          id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_id: string
          amount: number
          created_at?: string | null
          destination_gateway: string
          id?: string
          status?: string
        }
        Update: {
          admin_id?: string
          amount?: number
          created_at?: string | null
          destination_gateway?: string
          id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_withdrawals_admin_id_fkey"
            columns: ["admin_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_audit_logs: {
        Row: {
          action: string
          actor_user_id: string | null
          created_at: string
          details_json: NonNullable<Json>
          id: string
          target_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_user_id?: string | null
          created_at?: string
          details_json: NonNullable<Json>
          id?: string
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string | null
          created_at?: string
          details_json?: NonNullable<Json>
          id?: string
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_audit_logs_actor_user_id_fkey"
            columns: ["actor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_audit_logs_target_user_id_fkey"
            columns: ["target_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_chat_conversations: {
        Row: {
          conversation_type: string
          created_at: string
          created_by_user_id: string
          id: string
          is_archived: boolean
          title: string
        }
        ComputedFields: never
        Insert: {
          conversation_type: string
          created_at?: string
          created_by_user_id: string
          id?: string
          is_archived: boolean
          title: string
        }
        Update: {
          conversation_type?: string
          created_at?: string
          created_by_user_id?: string
          id?: string
          is_archived?: boolean
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_chat_conversations_created_by_user_id_fkey"
            columns: ["created_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_chat_members: {
        Row: {
          added_by_user_id: string | null
          conversation_id: string
          joined_at: string
          last_read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_by_user_id?: string | null
          conversation_id: string
          joined_at: string
          last_read_at?: string | null
          user_id: string
        }
        Update: {
          added_by_user_id?: string | null
          conversation_id?: string
          joined_at?: string
          last_read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_chat_members_added_by_user_id_fkey"
            columns: ["added_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_chat_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "team_chat_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_chat_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_chat_messages: {
        Row: {
          attachment_url: string | null
          body: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          sender_user_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          body: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          sender_user_id: string
        }
        Update: {
          attachment_url?: string | null
          body?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          sender_user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_chat_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "team_chat_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_chat_messages_sender_user_id_fkey"
            columns: ["sender_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_conversation_members: {
        Row: {
          added_by: string | null
          conversation_id: string
          joined_at: string
          last_read_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          conversation_id: string
          joined_at?: string
          last_read_at?: string | null
          user_id: string
        }
        Update: {
          added_by?: string | null
          conversation_id?: string
          joined_at?: string
          last_read_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_conversation_members_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_conversation_members_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "team_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_conversation_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_conversations: {
        Row: {
          conversation_type: string
          created_at: string
          created_by: string
          department_id: string | null
          id: string
          is_archived: boolean
          title: string | null
        }
        ComputedFields: never
        Insert: {
          conversation_type: string
          created_at?: string
          created_by: string
          department_id?: string | null
          id?: string
          is_archived?: boolean
          title?: string | null
        }
        Update: {
          conversation_type?: string
          created_at?: string
          created_by?: string
          department_id?: string | null
          id?: string
          is_archived?: boolean
          title?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_conversations_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_conversations_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "team_departments"
            referencedColumns: ["id"]
          },
        ]
      }
      team_departments: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          is_active: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_departments_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_escalations: {
        Row: {
          assigned_to: string | null
          created_at: string
          escalation_level: string
          id: string
          raised_by: string
          reason: string
          resolution_note: string | null
          resolved_at: string | null
          status: string
          task_id: string | null
          ticket_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_to?: string | null
          created_at?: string
          escalation_level: string
          id?: string
          raised_by: string
          reason: string
          resolution_note?: string | null
          resolved_at?: string | null
          status?: string
          task_id?: string | null
          ticket_id?: string | null
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          created_at?: string
          escalation_level?: string
          id?: string
          raised_by?: string
          reason?: string
          resolution_note?: string | null
          resolved_at?: string | null
          status?: string
          task_id?: string | null
          ticket_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_escalations_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_escalations_raised_by_fkey"
            columns: ["raised_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_escalations_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "team_tasks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_escalations_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "platform_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      team_messages: {
        Row: {
          attachment_url: string | null
          body: string
          conversation_id: string
          created_at: string
          deleted_at: string | null
          edited_at: string | null
          id: string
          sender_id: string
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          body: string
          conversation_id: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          sender_id: string
        }
        Update: {
          attachment_url?: string | null
          body?: string
          conversation_id?: string
          created_at?: string
          deleted_at?: string | null
          edited_at?: string | null
          id?: string
          sender_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "team_conversations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_notifications: {
        Row: {
          body: string | null
          created_at: string
          entity_id: string | null
          entity_type: string | null
          event_type: string
          id: string
          read_at: string | null
          recipient_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_type: string
          id?: string
          read_at?: string | null
          recipient_id: string
          title: string
        }
        Update: {
          body?: string | null
          created_at?: string
          entity_id?: string | null
          entity_type?: string | null
          event_type?: string
          id?: string
          read_at?: string | null
          recipient_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_notifications_recipient_id_fkey"
            columns: ["recipient_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_task_updates: {
        Row: {
          attachment_url: string | null
          author_id: string
          body: string | null
          created_at: string
          id: string
          task_id: string
          update_type: string
        }
        ComputedFields: never
        Insert: {
          attachment_url?: string | null
          author_id: string
          body?: string | null
          created_at?: string
          id?: string
          task_id: string
          update_type: string
        }
        Update: {
          attachment_url?: string | null
          author_id?: string
          body?: string | null
          created_at?: string
          id?: string
          task_id?: string
          update_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_task_updates_author_id_fkey"
            columns: ["author_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_task_updates_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "team_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      team_tasks: {
        Row: {
          assigned_by: string
          assigned_to: string
          completed_at: string | null
          created_at: string
          department_id: string | null
          description: string | null
          due_at: string | null
          id: string
          status: string
          supervisor_id: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          assigned_by: string
          assigned_to: string
          completed_at?: string | null
          created_at?: string
          department_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          status?: string
          supervisor_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          assigned_by?: string
          assigned_to?: string
          completed_at?: string | null
          created_at?: string
          department_id?: string | null
          description?: string | null
          due_at?: string | null
          id?: string
          status?: string
          supervisor_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_tasks_assigned_by_fkey"
            columns: ["assigned_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_tasks_assigned_to_fkey"
            columns: ["assigned_to"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_tasks_department_id_fkey"
            columns: ["department_id"]
            isOneToOne: false
            referencedRelation: "team_departments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_tasks_supervisor_id_fkey"
            columns: ["supervisor_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_workspace_invitations: {
        Row: {
          accepted_at: string | null
          accepted_by_user_id: string | null
          appointment_title: string
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by_user_id: string
          permissions_json: NonNullable<Json>
          responsibilities_json: NonNullable<Json>
          revoked_at: string | null
          status: string
          supervisor_user_id: string | null
          token_hash: string
          workspace_role: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string | null
          accepted_by_user_id?: string | null
          appointment_title: string
          created_at?: string
          email: string
          expires_at: string
          id?: string
          invited_by_user_id: string
          permissions_json: NonNullable<Json>
          responsibilities_json: NonNullable<Json>
          revoked_at?: string | null
          status: string
          supervisor_user_id?: string | null
          token_hash: string
          workspace_role: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by_user_id?: string | null
          appointment_title?: string
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by_user_id?: string
          permissions_json?: NonNullable<Json>
          responsibilities_json?: NonNullable<Json>
          revoked_at?: string | null
          status?: string
          supervisor_user_id?: string | null
          token_hash?: string
          workspace_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_workspace_invitations_accepted_by_user_id_fkey"
            columns: ["accepted_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_workspace_invitations_invited_by_user_id_fkey"
            columns: ["invited_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_workspace_invitations_supervisor_user_id_fkey"
            columns: ["supervisor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      team_workspace_members: {
        Row: {
          accepted_at: string
          appointed_at: string
          appointed_by_user_id: string
          appointment_title: string
          permissions_json: NonNullable<Json>
          responsibilities_json: NonNullable<Json>
          status: string
          supervisor_user_id: string | null
          updated_at: string
          user_id: string
          workspace_role: string
        }
        ComputedFields: never
        Insert: {
          accepted_at: string
          appointed_at: string
          appointed_by_user_id: string
          appointment_title: string
          permissions_json: NonNullable<Json>
          responsibilities_json: NonNullable<Json>
          status: string
          supervisor_user_id?: string | null
          updated_at?: string
          user_id: string
          workspace_role: string
        }
        Update: {
          accepted_at?: string
          appointed_at?: string
          appointed_by_user_id?: string
          appointment_title?: string
          permissions_json?: NonNullable<Json>
          responsibilities_json?: NonNullable<Json>
          status?: string
          supervisor_user_id?: string | null
          updated_at?: string
          user_id?: string
          workspace_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_workspace_members_appointed_by_user_id_fkey"
            columns: ["appointed_by_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_workspace_members_supervisor_user_id_fkey"
            columns: ["supervisor_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_workspace_members_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      ticket_categories: {
        Row: {
          category_name: string
          created_at: string
          handling_priority: number
          id: string
          is_active: boolean
        }
        ComputedFields: never
        Insert: {
          category_name: string
          created_at?: string
          handling_priority?: number
          id?: string
          is_active?: boolean
        }
        Update: {
          category_name?: string
          created_at?: string
          handling_priority?: number
          id?: string
          is_active?: boolean
        }
        Relationships: []
      }
      ticket_messages: {
        Row: {
          body: string
          created_at: string
          id: string
          read_by_staff: boolean
          read_by_user: boolean
          sender_id: string
          sender_role: string
          ticket_id: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          read_by_staff?: boolean
          read_by_user?: boolean
          sender_id: string
          sender_role: string
          ticket_id: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          read_by_staff?: boolean
          read_by_user?: boolean
          sender_id?: string
          sender_role?: string
          ticket_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ticket_messages_sender_id_fkey"
            columns: ["sender_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ticket_messages_ticket_id_fkey"
            columns: ["ticket_id"]
            isOneToOne: false
            referencedRelation: "platform_tickets"
            referencedColumns: ["id"]
          },
        ]
      }
      transactional_ledger: {
        Row: {
          created_at: string | null
          currency_code: string
          flow_direction: string
          gateway_id: string | null
          gross_amount: number
          id: string
          net_amount: number
          operator_reference: string
          payment_method_id: string | null
          reversal_reason: string | null
          reversal_reference: string | null
          reversed_at: string | null
          status: string
          system_fee_cut: number
          updated_at: string | null
          user_id: string
          user_phone_number: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          currency_code: string
          flow_direction: string
          gateway_id?: string | null
          gross_amount: number
          id?: string
          net_amount?: number
          operator_reference: string
          payment_method_id?: string | null
          reversal_reason?: string | null
          reversal_reference?: string | null
          reversed_at?: string | null
          status?: string
          system_fee_cut?: number
          updated_at?: string | null
          user_id: string
          user_phone_number: string
        }
        Update: {
          created_at?: string | null
          currency_code?: string
          flow_direction?: string
          gateway_id?: string | null
          gross_amount?: number
          id?: string
          net_amount?: number
          operator_reference?: string
          payment_method_id?: string | null
          reversal_reason?: string | null
          reversal_reference?: string | null
          reversed_at?: string | null
          status?: string
          system_fee_cut?: number
          updated_at?: string | null
          user_id?: string
          user_phone_number?: string
        }
        Relationships: [
          {
            foreignKeyName: "transactional_ledger_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "transactional_ledger_gateway_id_fkey"
            columns: ["gateway_id"]
            isOneToOne: false
            referencedRelation: "system_providers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactional_ledger_payment_method_id_fkey"
            columns: ["payment_method_id"]
            isOneToOne: false
            referencedRelation: "payment_methods"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactional_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_activity: {
        Row: {
          created_at: string
          last_active_at: string | null
          last_login_at: string | null
          last_logout_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          last_active_at?: string | null
          last_login_at?: string | null
          last_logout_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          last_active_at?: string | null
          last_login_at?: string | null
          last_logout_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_activity_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_balances: {
        Row: {
          available_funds: number
          currency_code: string
          daily_withdrawn_reset_at: string
          daily_withdrawn_total: number
          id: string
          monthly_withdrawn_reset_at: string
          monthly_withdrawn_total: number
          referral_earnings_available: number
          referral_pending_lock: number
          referral_received_locked: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          available_funds?: number
          currency_code: string
          daily_withdrawn_reset_at?: string
          daily_withdrawn_total?: number
          id?: string
          monthly_withdrawn_reset_at?: string
          monthly_withdrawn_total?: number
          referral_earnings_available?: number
          referral_pending_lock?: number
          referral_received_locked?: number
          user_id: string
        }
        Update: {
          available_funds?: number
          currency_code?: string
          daily_withdrawn_reset_at?: string
          daily_withdrawn_total?: number
          id?: string
          monthly_withdrawn_reset_at?: string
          monthly_withdrawn_total?: number
          referral_earnings_available?: number
          referral_pending_lock?: number
          referral_received_locked?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_balances_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "user_balances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
          reason?: string | null
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_fkey"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_fkey"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_feed_post_preferences: {
        Row: {
          created_at: string
          post_id: string
          preference: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          preference: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          preference?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_feed_post_preferences_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_feed_post_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_feed_preferences: {
        Row: {
          autoplay_videos: boolean
          feed_sort_order: string
          hide_seen_posts: boolean
          show_following_posts: boolean
          show_sensitive_content: boolean
          show_shared_posts: boolean
          show_suggested_posts: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          autoplay_videos: boolean
          feed_sort_order: string
          hide_seen_posts: boolean
          show_following_posts: boolean
          show_sensitive_content: boolean
          show_shared_posts: boolean
          show_suggested_posts: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          autoplay_videos?: boolean
          feed_sort_order?: string
          hide_seen_posts?: boolean
          show_following_posts?: boolean
          show_sensitive_content?: boolean
          show_shared_posts?: boolean
          show_suggested_posts?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_feed_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_follows: {
        Row: {
          created_at: string
          follower_id: string
          following_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          follower_id: string
          following_id: string
        }
        Update: {
          created_at?: string
          follower_id?: string
          following_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_follows_follower_id_fkey"
            columns: ["follower_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_follows_following_id_fkey"
            columns: ["following_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_interest_signals: {
        Row: {
          score: number
          topic_key: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          score: number
          topic_key: string
          updated_at?: string
          user_id: string
        }
        Update: {
          score?: number
          topic_key?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_interest_signals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_legal_acceptances: {
        Row: {
          acceptance_method: string
          accepted_at: string
          accepted_ip: unknown
          accepted_user_agent: string | null
          document_id: string
          id: string
          ip_hash: string | null
          user_id: string
          version_id: string
        }
        ComputedFields: never
        Insert: {
          acceptance_method?: string
          accepted_at?: string
          accepted_ip?: unknown
          accepted_user_agent?: string | null
          document_id: string
          id?: string
          ip_hash?: string | null
          user_id: string
          version_id: string
        }
        Update: {
          acceptance_method?: string
          accepted_at?: string
          accepted_ip?: unknown
          accepted_user_agent?: string | null
          document_id?: string
          id?: string
          ip_hash?: string | null
          user_id?: string
          version_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_legal_acceptances_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "legal_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_legal_acceptances_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_legal_acceptances_version_id_fkey"
            columns: ["version_id"]
            isOneToOne: false
            referencedRelation: "legal_document_versions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_memberships: {
        Row: {
          created_at: string
          expires_at: string | null
          grant_reason: string | null
          granted_by: string | null
          id: string
          plan_id: string | null
          starts_at: string
          status: string
          tier: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          grant_reason?: string | null
          granted_by?: string | null
          id?: string
          plan_id?: string | null
          starts_at?: string
          status?: string
          tier: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          grant_reason?: string | null
          granted_by?: string | null
          id?: string
          plan_id?: string | null
          starts_at?: string
          status?: string
          tier?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_memberships_granted_by_fkey"
            columns: ["granted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_memberships_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "membership_plans"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          autoplay_videos: boolean
          created_at: string
          data_saver: boolean
          reduce_motion: boolean
          theme: string
          timezone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          autoplay_videos: boolean
          created_at?: string
          data_saver: boolean
          reduce_motion: boolean
          theme: string
          timezone: string
          updated_at?: string
          user_id: string
        }
        Update: {
          autoplay_videos?: boolean
          created_at?: string
          data_saver?: boolean
          reduce_motion?: boolean
          theme?: string
          timezone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_preferences_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_privacy_settings: {
        Row: {
          allow_messages_from: string
          allow_tagging: boolean
          created_at: string
          default_post_visibility: string
          mentioning_visibility: string
          profile_visibility: string
          show_online_status: boolean
          tagging_audience: string
          tagging_visibility: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          allow_messages_from: string
          allow_tagging: boolean
          created_at?: string
          default_post_visibility: string
          mentioning_visibility: string
          profile_visibility: string
          show_online_status: boolean
          tagging_audience: string
          tagging_visibility: string
          updated_at?: string
          user_id: string
        }
        Update: {
          allow_messages_from?: string
          allow_tagging?: boolean
          created_at?: string
          default_post_visibility?: string
          mentioning_visibility?: string
          profile_visibility?: string
          show_online_status?: boolean
          tagging_audience?: string
          tagging_visibility?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_privacy_settings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_profile_details_visibility: {
        Row: {
          bio: string
          created_at: string
          email: string
          joined: string
          location: string
          occupation: string
          phone: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          bio: string
          created_at?: string
          email: string
          joined: string
          location: string
          occupation: string
          phone: string
          updated_at?: string
          user_id: string
        }
        Update: {
          bio?: string
          created_at?: string
          email?: string
          joined?: string
          location?: string
          occupation?: string
          phone?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_profile_details_visibility_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_reports: {
        Row: {
          created_at: string
          details: string | null
          id: string
          reason: string
          reported_user_id: string
          reporter_id: string
          reviewed_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          details?: string | null
          id?: string
          reason: string
          reported_user_id: string
          reporter_id: string
          reviewed_at?: string | null
          status: string
        }
        Update: {
          created_at?: string
          details?: string | null
          id?: string
          reason?: string
          reported_user_id?: string
          reporter_id?: string
          reviewed_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_reports_reported_user_id_fkey"
            columns: ["reported_user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_reports_reporter_id_fkey"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_security_events: {
        Row: {
          country_code: string | null
          created_at: string
          device_label: string | null
          event_status: string
          event_type: string
          id: string
          ip_hash: string | null
          metadata_json: Json | null
          user_agent: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          country_code?: string | null
          created_at?: string
          device_label?: string | null
          event_status: string
          event_type: string
          id?: string
          ip_hash?: string | null
          metadata_json?: Json | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          country_code?: string | null
          created_at?: string
          device_label?: string | null
          event_status?: string
          event_type?: string
          id?: string
          ip_hash?: string | null
          metadata_json?: Json | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_security_events_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_sessions: {
        Row: {
          created_at: string
          device_id: string | null
          expires_at: string
          id: string
          ip_address_hash: string | null
          last_seen_at: string | null
          revoked_at: string | null
          session_token_hash: string
          status: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_id?: string | null
          expires_at: string
          id?: string
          ip_address_hash?: string | null
          last_seen_at?: string | null
          revoked_at?: string | null
          session_token_hash: string
          status?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          device_id?: string | null
          expires_at?: string
          id?: string
          ip_address_hash?: string | null
          last_seen_at?: string | null
          revoked_at?: string | null
          session_token_hash?: string
          status?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_sessions_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      user_withdrawals: {
        Row: {
          completed_at: string | null
          created_at: string | null
          currency_code: string
          destination_phone: string | null
          destination_provider: string | null
          failure_reason: string | null
          fee_charged: number
          gateway_provider: string | null
          gateway_reference: string | null
          id: string
          idempotency_key: string | null
          net_disbursement: number
          processed_at: string | null
          requested_amount: number
          source_bucket: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string | null
          currency_code?: string
          destination_phone?: string | null
          destination_provider?: string | null
          failure_reason?: string | null
          fee_charged?: number
          gateway_provider?: string | null
          gateway_reference?: string | null
          id?: string
          idempotency_key?: string | null
          net_disbursement?: number
          processed_at?: string | null
          requested_amount: number
          source_bucket?: string
          status?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string | null
          currency_code?: string
          destination_phone?: string | null
          destination_provider?: string | null
          failure_reason?: string | null
          fee_charged?: number
          gateway_provider?: string | null
          gateway_reference?: string | null
          id?: string
          idempotency_key?: string | null
          net_disbursement?: number
          processed_at?: string | null
          requested_amount?: number
          source_bucket?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_withdrawals_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      users: {
        Row: {
          account_status: string
          allow_mentioning: string | null
          allow_tagging: string
          auth_subject: string | null
          avatar_key: string | null
          avatar_url: string | null
          banned: boolean
          banned_at: string | null
          banned_reason: string | null
          bio: string | null
          biometric_credential_id: string | null
          biometric_enabled: boolean
          chat_theme: string | null
          chat_theme_custom: Json | null
          city: string | null
          country_iso: string | null
          cover_url: string | null
          created_at: string
          date_of_birth: string | null
          default_post_privacy: string | null
          deleted_at: string | null
          device_fingerprint: string | null
          direct_subscribed_count: number
          display_name: string | null
          email: string
          email_verified: boolean | null
          email_verified_at: string | null
          followers_count: number
          gender: string | null
          id: string
          is_deactivated: boolean | null
          is_demo: boolean
          is_email_verified: boolean
          is_membership_exempt: boolean
          is_phone_verified: boolean
          is_premium: boolean
          is_subscribed: boolean
          last_active_at: string | null
          location_city: string | null
          location_country: string | null
          location_region: string | null
          membership_expires_at: string | null
          membership_grant_reason: string | null
          membership_granted_by: string | null
          membership_started_at: string | null
          membership_tier: string | null
          moderation_state: string
          moderation_state_changed_at: string | null
          moderation_state_changed_by: string | null
          momo_number: string | null
          momo_provider: string | null
          notify_comments: boolean
          notify_email: boolean
          notify_follows: boolean
          notify_orders: boolean
          notify_push: boolean
          notify_sms: boolean
          occupation: string | null
          onboarding_completed: boolean
          phone: string | null
          phone_verified_at: string | null
          preferred_lang: string | null
          privacy_accepted_at: string | null
          privacy_version: string | null
          profile_details_visibility: Json | null
          profile_visibility: string
          referral_code: string
          referred_by: string | null
          region: string | null
          reputation_score: number
          role: string
          sales_count: number
          signed_out_at: string | null
          signup_ip: string | null
          sound_enabled: boolean
          subscribed_at: string | null
          terms_accepted_at: string | null
          terms_version: string | null
          trial_ends_at: string | null
          trial_started_at: string | null
          updated_at: string
          username: string
          wallet_balance: number | null
          user_rating: number | null
        }
        ComputedFields: "user_rating"
        Insert: {
          account_status?: string
          allow_mentioning?: string | null
          allow_tagging?: string
          auth_subject?: string | null
          avatar_key?: string | null
          avatar_url?: string | null
          banned?: boolean
          banned_at?: string | null
          banned_reason?: string | null
          bio?: string | null
          biometric_credential_id?: string | null
          biometric_enabled?: boolean
          chat_theme?: string | null
          chat_theme_custom?: Json | null
          city?: string | null
          country_iso?: string | null
          cover_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          default_post_privacy?: string | null
          deleted_at?: string | null
          device_fingerprint?: string | null
          direct_subscribed_count?: number
          display_name?: string | null
          email: string
          email_verified?: boolean | null
          email_verified_at?: string | null
          followers_count?: number
          gender?: string | null
          id?: string
          is_deactivated?: boolean | null
          is_demo?: boolean
          is_email_verified?: boolean
          is_membership_exempt?: boolean
          is_phone_verified?: boolean
          is_premium?: boolean
          is_subscribed?: boolean
          last_active_at?: string | null
          location_city?: string | null
          location_country?: string | null
          location_region?: string | null
          membership_expires_at?: string | null
          membership_grant_reason?: string | null
          membership_granted_by?: string | null
          membership_started_at?: string | null
          membership_tier?: string | null
          moderation_state?: string
          moderation_state_changed_at?: string | null
          moderation_state_changed_by?: string | null
          momo_number?: string | null
          momo_provider?: string | null
          notify_comments?: boolean
          notify_email?: boolean
          notify_follows?: boolean
          notify_orders?: boolean
          notify_push?: boolean
          notify_sms?: boolean
          occupation?: string | null
          onboarding_completed?: boolean
          phone?: string | null
          phone_verified_at?: string | null
          preferred_lang?: string | null
          privacy_accepted_at?: string | null
          privacy_version?: string | null
          profile_details_visibility?: Json | null
          profile_visibility?: string
          referral_code?: string
          referred_by?: string | null
          region?: string | null
          reputation_score?: number
          role?: string
          sales_count?: number
          signed_out_at?: string | null
          signup_ip?: string | null
          sound_enabled?: boolean
          subscribed_at?: string | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
          username: string
          wallet_balance?: number | null
        }
        Update: {
          account_status?: string
          allow_mentioning?: string | null
          allow_tagging?: string
          auth_subject?: string | null
          avatar_key?: string | null
          avatar_url?: string | null
          banned?: boolean
          banned_at?: string | null
          banned_reason?: string | null
          bio?: string | null
          biometric_credential_id?: string | null
          biometric_enabled?: boolean
          chat_theme?: string | null
          chat_theme_custom?: Json | null
          city?: string | null
          country_iso?: string | null
          cover_url?: string | null
          created_at?: string
          date_of_birth?: string | null
          default_post_privacy?: string | null
          deleted_at?: string | null
          device_fingerprint?: string | null
          direct_subscribed_count?: number
          display_name?: string | null
          email?: string
          email_verified?: boolean | null
          email_verified_at?: string | null
          followers_count?: number
          gender?: string | null
          id?: string
          is_deactivated?: boolean | null
          is_demo?: boolean
          is_email_verified?: boolean
          is_membership_exempt?: boolean
          is_phone_verified?: boolean
          is_premium?: boolean
          is_subscribed?: boolean
          last_active_at?: string | null
          location_city?: string | null
          location_country?: string | null
          location_region?: string | null
          membership_expires_at?: string | null
          membership_grant_reason?: string | null
          membership_granted_by?: string | null
          membership_started_at?: string | null
          membership_tier?: string | null
          moderation_state?: string
          moderation_state_changed_at?: string | null
          moderation_state_changed_by?: string | null
          momo_number?: string | null
          momo_provider?: string | null
          notify_comments?: boolean
          notify_email?: boolean
          notify_follows?: boolean
          notify_orders?: boolean
          notify_push?: boolean
          notify_sms?: boolean
          occupation?: string | null
          onboarding_completed?: boolean
          phone?: string | null
          phone_verified_at?: string | null
          preferred_lang?: string | null
          privacy_accepted_at?: string | null
          privacy_version?: string | null
          profile_details_visibility?: Json | null
          profile_visibility?: string
          referral_code?: string
          referred_by?: string | null
          region?: string | null
          reputation_score?: number
          role?: string
          sales_count?: number
          signed_out_at?: string | null
          signup_ip?: string | null
          sound_enabled?: boolean
          subscribed_at?: string | null
          terms_accepted_at?: string | null
          terms_version?: string | null
          trial_ends_at?: string | null
          trial_started_at?: string | null
          updated_at?: string
          username?: string
          wallet_balance?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "users_country_iso_fkey"
            columns: ["country_iso"]
            isOneToOne: false
            referencedRelation: "regional_market_configurations"
            referencedColumns: ["country_iso"]
          },
          {
            foreignKeyName: "users_membership_granted_by_fkey"
            columns: ["membership_granted_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "users_moderation_state_changed_by_fkey"
            columns: ["moderation_state_changed_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "users_referred_by_fkey"
            columns: ["referred_by"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      video_assets: {
        Row: {
          created_at: string
          deleted_at: string | null
          duration_seconds: number | null
          failure_code: string | null
          height: number | null
          hls_key: string | null
          id: string
          max_duration_seconds: number
          mime_type: string
          owner_id: string
          post_id: string | null
          purpose: string
          related_id: string | null
          retention_expires_at: string | null
          source_bytes: number
          source_key: string
          status: string
          thumbnail_key: string | null
          updated_at: string
          width: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deleted_at?: string | null
          duration_seconds?: number | null
          failure_code?: string | null
          height?: number | null
          hls_key?: string | null
          id?: string
          max_duration_seconds: number
          mime_type: string
          owner_id: string
          post_id?: string | null
          purpose: string
          related_id?: string | null
          retention_expires_at?: string | null
          source_bytes: number
          source_key: string
          status: string
          thumbnail_key?: string | null
          updated_at?: string
          width?: number | null
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          duration_seconds?: number | null
          failure_code?: string | null
          height?: number | null
          hls_key?: string | null
          id?: string
          max_duration_seconds?: number
          mime_type?: string
          owner_id?: string
          post_id?: string | null
          purpose?: string
          related_id?: string | null
          retention_expires_at?: string | null
          source_bytes?: number
          source_key?: string
          status?: string
          thumbnail_key?: string | null
          updated_at?: string
          width?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "video_assets_owner_id_fkey"
            columns: ["owner_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_assets_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
        ]
      }
      video_backup_jobs: {
        Row: {
          attempts: number
          checksum_sha256: string
          id: string
          last_error: string | null
          object_key: string
          status: string
          updated_at: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          checksum_sha256: string
          id?: string
          last_error?: string | null
          object_key: string
          status: string
          updated_at?: string
          video_id: string
        }
        Update: {
          attempts?: number
          checksum_sha256?: string
          id?: string
          last_error?: string | null
          object_key?: string
          status?: string
          updated_at?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_backup_jobs_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "video_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      video_cleanup_jobs: {
        Row: {
          attempts: number
          created_at: string
          id: string
          last_error: string | null
          status: string
          updated_at: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          created_at?: string
          id?: string
          last_error?: string | null
          status: string
          updated_at?: string
          video_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          status?: string
          updated_at?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_cleanup_jobs_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "video_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      video_processing_jobs: {
        Row: {
          attempts: number
          created_at: string
          id: string
          last_error: string | null
          status: string
          updated_at: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          attempts: number
          created_at?: string
          id?: string
          last_error?: string | null
          status: string
          updated_at?: string
          video_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          id?: string
          last_error?: string | null
          status?: string
          updated_at?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_processing_jobs_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "video_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      video_ratings: {
        Row: {
          created_at: string
          stars: number
          updated_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          stars: number
          updated_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          stars?: number
          updated_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_ratings_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_ratings_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "video_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      video_views: {
        Row: {
          created_at: string
          user_id: string
          video_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          user_id: string
          video_id: string
        }
        Update: {
          created_at?: string
          user_id?: string
          video_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_views_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "video_views_video_id_fkey"
            columns: ["video_id"]
            isOneToOne: false
            referencedRelation: "video_assets"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_historical_ledger: {
        Row: {
          amount_mutated: number
          associated_reference_id: string | null
          created_at: string | null
          currency_code: string
          description: string | null
          entry_type: string
          id: string
          running_balance_snapshot: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount_mutated: number
          associated_reference_id?: string | null
          created_at?: string | null
          currency_code: string
          description?: string | null
          entry_type: string
          id?: string
          running_balance_snapshot: number
          user_id: string
        }
        Update: {
          amount_mutated?: number
          associated_reference_id?: string | null
          created_at?: string | null
          currency_code?: string
          description?: string | null
          entry_type?: string
          id?: string
          running_balance_snapshot?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_historical_ledger_currency_code_fkey"
            columns: ["currency_code"]
            isOneToOne: false
            referencedRelation: "currencies"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "wallet_historical_ledger_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      wallet_topups: {
        Row: {
          amount: number
          completed_at: string | null
          created_at: string
          currency_code: string
          id: string
          idempotency_key: string | null
          provider: string
          provider_checkout_url: string | null
          status: string
          transaction_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          completed_at?: string | null
          created_at?: string
          currency_code: string
          id?: string
          idempotency_key?: string | null
          provider: string
          provider_checkout_url?: string | null
          status?: string
          transaction_id: string
          user_id: string
        }
        Update: {
          amount?: number
          completed_at?: string | null
          created_at?: string
          currency_code?: string
          id?: string
          idempotency_key?: string | null
          provider?: string
          provider_checkout_url?: string | null
          status?: string
          transaction_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallet_topups_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      wallets: {
        Row: {
          available_funds: number
          daily_withdrawn_reset_at: string
          daily_withdrawn_total: number
          monthly_withdrawn_reset_at: string
          monthly_withdrawn_total: number
          referral_bonus_pending: number
          referral_earnings_available: number
          referral_pending_lock: number
          referral_received_locked: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          available_funds?: number
          daily_withdrawn_reset_at?: string
          daily_withdrawn_total?: number
          monthly_withdrawn_reset_at?: string
          monthly_withdrawn_total?: number
          referral_bonus_pending?: number
          referral_earnings_available?: number
          referral_pending_lock?: number
          referral_received_locked?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          available_funds?: number
          daily_withdrawn_reset_at?: string
          daily_withdrawn_total?: number
          monthly_withdrawn_reset_at?: string
          monthly_withdrawn_total?: number
          referral_bonus_pending?: number
          referral_earnings_available?: number
          referral_pending_lock?: number
          referral_received_locked?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "wallets_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      buyer_escrow_summary: {
        Row: {
          amount_in_escrow: number | null
          next_auto_release_at: string | null
          orders_in_escrow: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "orders_buyer_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      my_referral_dashboard: {
        Row: {
          created_at: string | null
          id: string | null
          points: number | null
          referred_id: string | null
          referred_username: string | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string | null
          points?: number | null
          referred_id?: string | null
          referred_username?: never
          status?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string | null
          points?: number | null
          referred_id?: string | null
          referred_username?: never
          status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "referrals_referred_id_fkey"
            columns: ["referred_id"]
            isOneToOne: true
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_method_options: {
        Row: {
          action: string | null
          country_iso: string | null
          fee_fixed: number | null
          fee_pct: number | null
          max_amount: number | null
          min_amount: number | null
          payment_method: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      _api_check: { Args: { p_sql: string }; Returns: string }
      _api_run: {
        Args: { p_params: Json; p_sql: string; p_swallow: boolean }
        Returns: Json
      }
      _cenpaya_momo_membership_get_internal: {
        Args: { p_payment_id: string }
        Returns: Json
      }
      _cenpaya_momo_membership_options_internal: {
        Args: {
          p_environment: string
          p_supported: string[]
          p_user_id: string
        }
        Returns: Json
      }
      _cenpaya_momo_membership_start_internal: {
        Args: {
          p_idempotency_key: string
          p_payment_method: string
          p_phone: string
          p_provider: string
          p_user_id: string
        }
        Returns: Json
      }
      _chat_notice: {
        Args: {
          p_actor: string
          p_event: string
          p_target?: string
          p_thread: string
          p_value?: string
        }
        Returns: undefined
      }
      _open_escrows_json: { Args: { p_limit: number }; Returns: Json }
      accept_service_order:
        | { Args: { p_order_id: string }; Returns: Json }
        | {
            Args: { p_confirmed_deadline: string; p_order_id: string }
            Returns: Json
          }
      accept_staff_invitation: { Args: { p_token: string }; Returns: Json }
      ack_cache_invalidations: { Args: { p_ids: number[] }; Returns: number }
      ack_media_deletions: { Args: { p_ids: number[] }; Returns: number }
      acting_user_allowed: { Args: { p_user_id: string }; Returns: boolean }
      add_group_members: {
        Args: { p_member_ids: string[]; p_thread: string }
        Returns: number
      }
      admin_add_country: {
        Args: {
          p_base_fee_pct?: number
          p_country_iso: string
          p_currency_code: string
          p_premium_fee_pct?: number
          p_withdrawal_fee_pct?: number
        }
        Returns: Json
      }
      admin_add_payment_method: {
        Args: { p_display_label: string; p_method_name: string }
        Returns: Json
      }
      admin_add_support_agent: { Args: { p_user_id: string }; Returns: Json }
      admin_assign_role: {
        Args: { p_new_role: string; p_target_user_id: string }
        Returns: Json
      }
      admin_available_gains: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_ban_user: {
        Args: { p_reason: string; p_target_id: string }
        Returns: Json
      }
      admin_create_payment_provider: {
        Args: {
          p_display_name: string
          p_priority?: number
          p_provider_name: string
          p_supported_countries?: string[]
        }
        Returns: Json
      }
      admin_escrow_action: {
        Args: {
          p_action: string
          p_id: string
          p_kind: string
          p_reason: string
        }
        Returns: Json
      }
      admin_gains_breakdown: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_get_payment_adapter_config: {
        Args: { p_provider_name: string }
        Returns: Json
      }
      admin_grant_membership: {
        Args: { p_reason: string; p_target_user_id: string }
        Returns: Json
      }
      admin_grant_permission: {
        Args: { p_permission_key: string; p_target_user_id: string }
        Returns: Json
      }
      admin_has_password: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_invite_staff: {
        Args: {
          p_department?: string
          p_email: string
          p_permissions?: Json
          p_role: string
          p_supervisor_id?: string
          p_title?: string
        }
        Returns: Json
      }
      admin_list_invitations: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_list_ledger: {
        Args: { p_flow?: string; p_limit?: number; p_offset?: number }
        Returns: Json
      }
      admin_list_open_escrows: { Args: { p_limit?: number }; Returns: Json }
      admin_list_providers: {
        Args: Record<PropertyKey, never>
        Returns: {
          adapter_configured: boolean
          display_name: string
          has_production_key: boolean
          has_sandbox_key: boolean
          id: string
          is_active: boolean
          priority: number
          production_updated_at: string
          provider_name: string
          provider_type: string
          sandbox_updated_at: string
          supported_countries: string[]
          worker_supported: boolean
        }[]
      }
      admin_list_tickets: {
        Args: { p_limit?: number; p_status?: string }
        Returns: Json
      }
      admin_list_users: {
        Args: {
          p_banned_only?: boolean
          p_limit?: number
          p_offset?: number
          p_role_filter?: string
          p_search?: string
        }
        Returns: Json
      }
      admin_moderate_user: {
        Args: {
          p_action: string
          p_duration_hours?: number
          p_evidence_urls?: string[]
          p_ip_address?: unknown
          p_reason: string
          p_target_user_id: string
        }
        Returns: Json
      }
      admin_money_circulation: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_money_circulation_full: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_remove_gateway_credentials: {
        Args: { p_environment?: string; p_provider_name: string }
        Returns: Json
      }
      admin_remove_support_agent: { Args: { p_user_id: string }; Returns: Json }
      admin_resolve_dispute: {
        Args: { p_dispute_id: string; p_notes?: string; p_outcome: string }
        Returns: Json
      }
      admin_revoke_invitation: { Args: { p_id: string }; Returns: Json }
      admin_revoke_membership: { Args: { p_target_id: string }; Returns: Json }
      admin_set_app_setting: {
        Args: { p_key: string; p_value: string }
        Returns: Json
      }
      admin_set_call_host: { Args: { p_host: string }; Returns: Json }
      admin_set_gateway_credentials: {
        Args: {
          p_api_public_key: string
          p_api_secret_key: string
          p_environment?: string
          p_provider_name: string
          p_webhook_secret?: string
        }
        Returns: Json
      }
      admin_set_gateway_credentials_map: {
        Args: {
          p_credentials: Json
          p_environment: string
          p_provider_name: string
        }
        Returns: Json
      }
      admin_set_password: {
        Args: { p_current_password?: string; p_new_password: string }
        Returns: Json
      }
      admin_set_payment_adapter_config: {
        Args: { p_config: Json; p_provider_name: string }
        Returns: Json
      }
      admin_set_provider_active: {
        Args: { p_active: boolean; p_provider_name: string }
        Returns: Json
      }
      admin_set_supported_country_active: {
        Args: { p_country_iso: string; p_is_active: boolean }
        Returns: Json
      }
      admin_set_team_member_status: {
        Args: { p_invitation_id: string; p_status: string }
        Returns: Json
      }
      admin_set_video_host: { Args: { p_host: string }; Returns: Json }
      admin_set_video_posts: {
        Args: { p_enabled: boolean; p_max_minutes?: number }
        Returns: Json
      }
      admin_toggle_calls: {
        Args: { p_enabled: boolean; p_max_minutes?: number }
        Returns: Json
      }
      admin_toggle_payment_method: {
        Args: { p_active: boolean; p_method_name: string }
        Returns: Json
      }
      admin_toggle_video: {
        Args: { p_enabled: boolean; p_max_seconds?: number }
        Returns: Json
      }
      admin_topup_my_wallet: {
        Args: { p_amount: number; p_reason?: string }
        Returns: Json
      }
      admin_unban_user: { Args: { p_target_id: string }; Returns: Json }
      admin_update_region: {
        Args: {
          p_base_fee_pct?: number
          p_country_iso: string
          p_is_operational?: boolean
          p_premium_fee_pct?: number
          p_withdrawal_fee_pct?: number
        }
        Returns: Json
      }
      admin_update_team_appointment: {
        Args: {
          p_department: string
          p_invitation_id: string
          p_supervisor_id?: string
          p_title: string
        }
        Returns: Json
      }
      admin_update_team_permissions: {
        Args: { p_invitation_id: string; p_permissions: Json }
        Returns: Json
      }
      admin_upsert_country_price: {
        Args: {
          p_amount: number
          p_country_iso: string
          p_currency_code: string
          p_is_active: boolean
          p_price_key: string
        }
        Returns: Json
      }
      admin_upsert_supported_country: {
        Args: {
          p_base_fee_pct: number
          p_country_iso: string
          p_currency_code: string
          p_currency_value_in_xaf: number
          p_enabled_methods: string[]
          p_fee_fixed_base: number
          p_fee_fixed_premium: number
          p_flag_emoji: string
          p_is_active: boolean
          p_name: string
          p_phone_prefix: string
          p_premium_fee_pct: number
          p_regions: string[]
          p_withdrawal_fee_pct: number
        }
        Returns: Json
      }
      admin_upsert_team_department: {
        Args: { p_description?: string; p_name: string }
        Returns: Json
      }
      admin_verify_order_delivery: {
        Args: {
          p_delivery_method: string
          p_estimated_delivery_at: string
          p_inspection_window_hours: number
          p_order_id: string
          p_tracking_number: string
        }
        Returns: Json
      }
      admin_verify_password: { Args: { p_password: string }; Returns: Json }
      admin_video_status: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_withdraw_from_my_wallet: {
        Args: { p_amount: number; p_momo_number: string; p_provider: string }
        Returns: Json
      }
      admin_withdraw_gains_to_wallet: {
        Args: { p_amount: number }
        Returns: Json
      }
      admin_withdraw_platform_gains: {
        Args: { p_amount: number; p_destination: string; p_gateway: string }
        Returns: Json
      }
      api_exec: { Args: { p_params?: Json; p_sql: string }; Returns: Json }
      api_exec_batch: { Args: { p_stmts: Json }; Returns: Json }
      apply_referral_reward: {
        Args: { p_referral_id: string }
        Returns: undefined
      }
      approve_service_deadline_change: {
        Args: { p_change_id: string }
        Returns: Json
      }
      approve_service_delivery: { Args: { p_order_id: string }; Returns: Json }
      approve_service_milestone: {
        Args: { p_milestone_id: string; p_order_id: string }
        Returns: Json
      }
      assert_payment_worker: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      auto_lift_expired_suspensions: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      auto_release_service_milestone: {
        Args: { p_milestone_id: string; p_order_id: string }
        Returns: undefined
      }
      auto_release_service_orders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      boost_price_for: {
        Args: { p_tier_code: string; p_user_id: string }
        Returns: {
          amount: number
          currency_code: string
        }[]
      }
      buyer_confirm_service_order: {
        Args: { p_order_id: string }
        Returns: Json
      }
      buyer_mark_received: { Args: { p_order_id: string }; Returns: string }
      can_post_social: { Args: { p_user_id?: string }; Returns: boolean }
      can_sell: {
        Args: { p_listing_type?: string; p_user_id?: string }
        Returns: boolean
      }
      can_send_voice_note: { Args: { p_user_id?: string }; Returns: boolean }
      cenpaya_activate_membership: {
        Args: { p_idempotency_key: string; p_user_id: string }
        Returns: Json
      }
      cenpaya_calculate_platform_fee: {
        Args: { p_amount: number; p_seller_id: string }
        Returns: {
          calculated_fee_fixed: number
          calculated_fee_pct: number
          calculated_platform_fee: number
        }[]
      }
      cenpaya_charge_boost: {
        Args: {
          p_boost_id: string
          p_duration_hours?: number
          p_listing_id: string
          p_tier: string
          p_user_id: string
        }
        Returns: Json
      }
      cenpaya_charge_boost_impl: {
        Args: {
          p_boost_id: string
          p_duration_hours?: number
          p_listing_id: string
          p_tier: string
          p_user_id: string
        }
        Returns: Json
      }
      cenpaya_is_premium: { Args: { p_user_id: string }; Returns: boolean }
      cenpaya_momo_membership_attach: {
        Args: { p_payment_id: string; p_provider_reference: string }
        Returns: Json
      }
      cenpaya_momo_membership_confirm: {
        Args: {
          p_currency: string
          p_paid_amount: number
          p_payment_id: string
          p_provider_reference: string
          p_reason?: string
          p_success: boolean
        }
        Returns: Json
      }
      cenpaya_momo_membership_expire: {
        Args: { p_payment_id: string }
        Returns: undefined
      }
      cenpaya_momo_membership_fail: {
        Args: { p_payment_id: string; p_reason: string; p_uncertain?: boolean }
        Returns: Json
      }
      cenpaya_momo_membership_find: {
        Args: { p_provider: string; p_reference: string }
        Returns: string
      }
      cenpaya_momo_membership_get: {
        Args: { p_payment_id: string }
        Returns: Json
      }
      cenpaya_momo_membership_options: {
        Args: {
          p_environment: string
          p_supported: string[]
          p_user_id: string
        }
        Returns: Json
      }
      cenpaya_momo_membership_poll_claim: {
        Args: { p_limit?: number }
        Returns: {
          activation_error: string | null
          completed_at: string | null
          created_at: string
          currency_code: string
          failure_reason: string | null
          gateway_fee: number
          gross_amount: number
          id: string
          idempotency_key: string
          next_poll_at: string
          payment_method: string
          phone: string
          plan_code: string
          plan_price: number
          provider: string
          provider_reference: string | null
          status: string
          topup_id: string | null
          updated_at: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "membership_momo_payments"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      cenpaya_momo_membership_start: {
        Args: {
          p_idempotency_key: string
          p_payment_method: string
          p_phone: string
          p_provider: string
          p_user_id: string
        }
        Returns: Json
      }
      cenpaya_refresh_dispute_hold: {
        Args: { p_order_id: string; p_order_type: string }
        Returns: undefined
      }
      cenpaya_sync_account_controls: {
        Args: {
          p_banned: boolean
          p_country_iso: string
          p_deactivated: boolean
          p_email_verified: boolean
          p_user_id: string
        }
        Returns: Json
      }
      cenpaya_sync_admin_grant: {
        Args: {
          p_action: string
          p_actor: string
          p_permission_key: string
          p_user_id: string
        }
        Returns: Json
      }
      cenpaya_sync_user_identity: {
        Args: { p_email: string; p_user_id: string }
        Returns: Json
      }
      cenpaya_upsert_user_projection: {
        Args: {
          p_country_iso: string
          p_created_at?: string
          p_email: string
          p_id: string
          p_username: string
        }
        Returns: Json
      }
      chat_sync_messages: {
        Args: { p_after_seq?: number; p_limit?: number; p_thread: string }
        Returns: {
          client_msg_id: string | null
          created_at: string
          delivered_at: string | null
          disappears_at: string | null
          id: string
          media_duration_seconds: number | null
          media_key: string | null
          media_url: string | null
          message_text: string | null
          message_type: string
          read_at: string | null
          sender_id: string
          seq: number | null
          shared_post_id: string | null
          status: string
          thread_id: string
          updated_at: string
          video_asset_id: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "chat_messages"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      check_rate_limit: {
        Args: {
          p_action: string
          p_max_attempts: number
          p_user_id: string
          p_window_minutes: number
        }
        Returns: boolean
      }
      claim_cache_invalidations: {
        Args: { p_limit?: number }
        Returns: {
          cache_key: string
          id: number
        }[]
      }
      claim_media_deletions: {
        Args: { p_limit?: number }
        Returns: {
          id: number
          r2_object_key: string
        }[]
      }
      claim_monthly_subscriber_boost: {
        Args: { p_listing_id: string }
        Returns: Json
      }
      claim_wallet_topup_initiation: {
        Args: { p_topup_id: string }
        Returns: boolean
      }
      claim_withdrawal_provider_payout: {
        Args: { p_gateway_provider: string; p_withdrawal_id: string }
        Returns: boolean
      }
      complete_onboarding: {
        Args: {
          p_city: string
          p_country_iso: string
          p_location_city: string
          p_occupation: string
          p_region: string
        }
        Returns: Json
      }
      cp_demo_slug: { Args: { t: string }; Returns: string }
      create_chat_group: {
        Args: {
          p_description?: string
          p_member_ids: string[]
          p_title: string
        }
        Returns: string
      }
      create_my_profile: {
        Args: { p_country_iso?: string; p_username: string }
        Returns: Json
      }
      create_referral: {
        Args: { p_referred_id: string; p_referrer_id: string }
        Returns: Json
      }
      create_referral_by_code: {
        Args: { p_referral_code: string; p_referred_id: string }
        Returns: Json
      }
      create_service_order: {
        Args: {
          p_amount: number
          p_due_at: string
          p_milestones?: Json
          p_package_id: string
          p_requirements: string
          p_seller_id: string
          p_service_id: string
        }
        Returns: Json
      }
      create_ticket: {
        Args: {
          p_associated_order_id?: string
          p_body: string
          p_category_id?: string
          p_subject: string
        }
        Returns: Json
      }
      create_wallet_topup_intent: {
        Args: {
          p_amount: number
          p_idempotency_key: string
          p_provider: string
        }
        Returns: string
      }
      create_withdrawal: {
        Args: {
          p_amount: number
          p_destination_phone?: string
          p_destination_provider?: string
          p_source_bucket?: string
          p_user_id: string
        }
        Returns: string
      }
      create_withdrawal_idempotent: {
        Args: {
          p_amount: number
          p_destination_phone: string
          p_destination_provider: string
          p_gateway_provider: string
          p_idempotency_key: string
          p_source_bucket: string
          p_user_id: string
        }
        Returns: string
      }
      credit_topup: {
        Args: { p_amount: number; p_reference?: string; p_user_id: string }
        Returns: undefined
      }
      credit_wallet_topup: { Args: { p_topup_id: string }; Returns: boolean }
      d1_dump: {
        Args: { chunk?: number; tbl: string; where_clause?: string }
        Returns: string
      }
      d1_q: { Args: { v: string }; Returns: string }
      delete_my_account: { Args: Record<PropertyKey, never>; Returns: Json }
      engineering_admin_list: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      engineering_appoint_member: {
        Args: {
          p_engineering_role: string
          p_is_lead?: boolean
          p_user_id: string
        }
        Returns: Json
      }
      engineering_assign_task: {
        Args: {
          p_assigned_to: string
          p_description: string
          p_due_at?: string
          p_title: string
        }
        Returns: Json
      }
      engineering_available_users: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      engineering_my_profile: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      engineering_remove_member: {
        Args: { p_appointment_id: string }
        Returns: Json
      }
      enqueue_cache_invalidation: {
        Args: { p_key: string }
        Returns: undefined
      }
      enqueue_notification: {
        Args: {
          p_channel: string
          p_destination: string
          p_payload: string
          p_user_id: string
        }
        Returns: undefined
      }
      escrow_auto_48h: { Args: Record<PropertyKey, never>; Returns: undefined }
      expire_memberships: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      fail_wallet_topup_from_gateway: {
        Args: {
          p_provider: string
          p_provider_transaction_id: string
          p_topup_id: string
        }
        Returns: boolean
      }
      finalize_withdrawal_from_gateway: {
        Args: {
          p_failure_reason?: string
          p_gateway_provider: string
          p_gateway_reference?: string
          p_outcome: string
          p_withdrawal_id: string
        }
        Returns: boolean
      }
      generate_referral_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_aggregator_fee: {
        Args: {
          p_action: string
          p_amount: number
          p_country: string
          p_method: string
          p_provider: string
        }
        Returns: Json
      }
      get_boost_eligibility: { Args: Record<PropertyKey, never>; Returns: Json }
      get_my_personal_details: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_operational_providers:
        | {
            Args: { p_type: string }
            Returns: {
              display_name: string
              has_key: boolean
              provider_name: string
            }[]
          }
        | {
            Args: { p_country?: string; p_type: string }
            Returns: {
              display_name: string
              has_key: boolean
              priority: number
              provider_name: string
            }[]
          }
      get_or_create_direct_chat: { Args: { p_other: string }; Returns: string }
      get_primary_provider: { Args: { p_type: string }; Returns: string }
      get_ticket_thread: { Args: { p_ticket_id: string }; Returns: Json }
      get_wallet_topup_status: { Args: { p_topup_id: string }; Returns: Json }
      global_search: {
        Args: { p_limit?: number; p_query: string; p_scope?: string }
        Returns: {
          created_at: string
          rank: number
          result_id: string
          result_type: string
          snippet: string
          subtitle: string
          title: string
        }[]
      }
      has_permission: {
        Args: { p_permission_key: string; p_user_id?: string }
        Returns: boolean
      }
      is_active_team_member: { Args: { p_user_id?: string }; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_chat_admin: { Args: { p_thread: string }; Returns: boolean }
      is_chat_member: { Args: { p_thread: string }; Returns: boolean }
      is_member: { Args: { p_user_id?: string }; Returns: boolean }
      is_owner: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_payment_worker: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_super_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_support_or_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_withdrawals_locked: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      leave_chat: { Args: { p_thread: string }; Returns: undefined }
      list_boost_tiers: { Args: Record<PropertyKey, never>; Returns: Json }
      list_my_tickets: { Args: Record<PropertyKey, never>; Returns: Json }
      listing_boost_expiry: { Args: { p_listing_id: string }; Returns: string }
      mark_signed_in: { Args: Record<PropertyKey, never>; Returns: undefined }
      mark_signed_out: { Args: Record<PropertyKey, never>; Returns: undefined }
      mark_ticket_read: { Args: { p_ticket_id: string }; Returns: Json }
      mark_user_subscribed: {
        Args: { p_payment_method: string; p_user_id: string }
        Returns: undefined
      }
      needs_full_reauth: { Args: { p_user_id?: string }; Returns: boolean }
      on_user_subscribed: { Args: { p_user_id: string }; Returns: Json }
      open_product_dispute: {
        Args: { p_order_id: string; p_reason: string }
        Returns: Json
      }
      open_service_dispute: {
        Args: { p_order_id: string; p_reason: string }
        Returns: Json
      }
      owner_add_super_admin: { Args: { p_user_id: string }; Returns: Json }
      owner_remove_super_admin: { Args: { p_user_id: string }; Returns: Json }
      pay_referral_bonus: { Args: { p_referral_id: string }; Returns: Json }
      platform_vault_get: {
        Args: { p_environment: string; p_provider: string }
        Returns: Json
      }
      platform_vault_remove: {
        Args: { p_environment: string; p_key: string; p_provider: string }
        Returns: Json
      }
      platform_vault_set: {
        Args: {
          p_environment: string
          p_key: string
          p_provider: string
          p_value: string
        }
        Returns: Json
      }
      purge_expired_chat_messages: {
        Args: { p_batch?: number }
        Returns: number
      }
      recompute_all_reputations: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      recompute_reputation: { Args: { p_user_id: string }; Returns: undefined }
      record_wallet_topup_provider_reference: {
        Args: {
          p_checkout_url?: string
          p_provider: string
          p_provider_transaction_id: string
          p_topup_id: string
        }
        Returns: boolean
      }
      record_withdrawal_provider_reference: {
        Args: {
          p_gateway_provider: string
          p_gateway_reference: string
          p_withdrawal_id: string
        }
        Returns: boolean
      }
      refund_order_escrow: {
        Args: { p_order_id: string; p_reason: string }
        Returns: Json
      }
      refund_service_order: {
        Args: { p_order_id: string; p_reason: string }
        Returns: Json
      }
      release_bypass_holds: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      release_order_escrow: { Args: { p_order_id: string }; Returns: undefined }
      release_service_order_escrow: {
        Args: { p_service_order_id: string }
        Returns: undefined
      }
      remove_group_member: {
        Args: { p_thread: string; p_user: string }
        Returns: undefined
      }
      renew_membership: { Args: { p_user_id: string }; Returns: Json }
      request_service_deadline_change: {
        Args: { p_new_deadline: string; p_order_id: string }
        Returns: Json
      }
      request_service_revision: {
        Args: { p_milestone_id: string; p_note: string; p_order_id: string }
        Returns: Json
      }
      request_withdrawal: {
        Args: { p_amount: number; p_user_id: string; p_wallet: string }
        Returns: Json
      }
      reset_failed_notifications: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      resolve_referral: { Args: { p_referral_id: string }; Returns: undefined }
      rls_blocked: { Args: { p: string }; Returns: boolean }
      rls_community_member: { Args: { c: string }; Returns: boolean }
      rls_follows: { Args: { p: string }; Returns: boolean }
      rls_is_friend: { Args: { p: string }; Returns: boolean }
      role_rank: { Args: { p_role: string }; Returns: number }
      seller_mark_delivered: {
        Args: { p_order_id: string; p_photo_hash: string; p_photo_url: string }
        Returns: string
      }
      send_chat_message: {
        Args: {
          p_client_msg_id: string
          p_text: string
          p_thread: string
          p_type?: string
        }
        Returns: {
          client_msg_id: string | null
          created_at: string
          delivered_at: string | null
          disappears_at: string | null
          id: string
          media_duration_seconds: number | null
          media_key: string | null
          media_url: string | null
          message_text: string | null
          message_type: string
          read_at: string | null
          sender_id: string
          seq: number | null
          shared_post_id: string | null
          status: string
          thread_id: string
          updated_at: string
          video_asset_id: string | null
        }
        SetofOptions: {
          from: "*"
          to: "chat_messages"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      send_ticket_message: {
        Args: { p_body: string; p_ticket_id: string }
        Returns: Json
      }
      service_fail_wallet_topup: {
        Args: { p_provider: string; p_reference: string }
        Returns: string
      }
      service_settle_wallet_topup: {
        Args: {
          p_amount: number
          p_currency: string
          p_provider: string
          p_reference: string
        }
        Returns: string
      }
      set_chat_disappearing: {
        Args: { p_seconds: number; p_thread: string }
        Returns: undefined
      }
      set_group_admin: {
        Args: { p_admin: boolean; p_thread: string; p_user: string }
        Returns: undefined
      }
      set_group_permissions: {
        Args: {
          p_admins_only_info: boolean
          p_admins_only_messages: boolean
          p_thread: string
        }
        Returns: undefined
      }
      set_ticket_status: {
        Args: { p_status: string; p_ticket_id: string }
        Returns: Json
      }
      setting: { Args: { k: string }; Returns: number }
      settle_wallet_topup_from_gateway: {
        Args: {
          p_amount: number
          p_currency_code: string
          p_provider: string
          p_provider_transaction_id: string
          p_topup_id: string
        }
        Returns: boolean
      }
      staff_claim_ticket: { Args: { p_ticket_id: string }; Returns: Json }
      staff_list_tickets: { Args: { p_scope?: string }; Returns: Json }
      staff_my_profile: { Args: Record<PropertyKey, never>; Returns: Json }
      start_membership_trial: { Args: { p_user_id?: string }; Returns: Json }
      submit_service_delivery: {
        Args: {
          p_delivery_file_url?: string
          p_delivery_note: string
          p_order_id: string
        }
        Returns: Json
      }
      submit_service_milestone: {
        Args: {
          p_delivery_file_url?: string
          p_delivery_note: string
          p_milestone_id: string
          p_order_id: string
        }
        Returns: Json
      }
      team_admin_overview: { Args: Record<PropertyKey, never>; Returns: Json }
      team_assign_task: {
        Args: {
          p_assigned_to: string
          p_department_id?: string
          p_description: string
          p_due_at?: string
          p_title: string
        }
        Returns: Json
      }
      team_available_colleagues: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      team_create_conversation: {
        Args: {
          p_department_id?: string
          p_member_ids: string[]
          p_title: string
          p_type: string
        }
        Returns: Json
      }
      team_get_messages: { Args: { p_conversation_id: string }; Returns: Json }
      team_list_conversations: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      team_list_departments: { Args: Record<PropertyKey, never>; Returns: Json }
      team_list_escalations: { Args: Record<PropertyKey, never>; Returns: Json }
      team_mark_notification_read: { Args: { p_id: string }; Returns: Json }
      team_my_notifications: { Args: { p_limit?: number }; Returns: Json }
      team_my_tasks: { Args: Record<PropertyKey, never>; Returns: Json }
      team_raise_escalation: {
        Args: {
          p_assigned_to?: string
          p_level: string
          p_reason: string
          p_task_id?: string
          p_ticket_id?: string
        }
        Returns: Json
      }
      team_search_messages: {
        Args: { p_limit?: number; p_query: string }
        Returns: Json
      }
      team_send_message: {
        Args: {
          p_attachment_url?: string
          p_body: string
          p_conversation_id: string
        }
        Returns: Json
      }
      team_update_escalation: {
        Args: { p_id: string; p_note?: string; p_status: string }
        Returns: Json
      }
      team_update_task: {
        Args: {
          p_attachment_url?: string
          p_body?: string
          p_status: string
          p_task_id: string
        }
        Returns: Json
      }
      touch_user_activity: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      transition_escrow: {
        Args: { p_order_id: string; p_target_status: string }
        Returns: boolean
      }
      update_group_info: {
        Args: {
          p_avatar_key?: string
          p_description?: string
          p_thread: string
          p_title?: string
        }
        Returns: undefined
      }
      update_my_payment_preferences: {
        Args: {
          p_country_iso: string
          p_momo_number: string
          p_momo_provider: string
        }
        Returns: Json
      }
      update_my_profile: {
        Args: {
          p_allow_tagging?: string
          p_bio?: string
          p_date_of_birth?: string
          p_location_city?: string
          p_profile_visibility?: string
        }
        Returns: Json
      }
      update_notification_prefs: {
        Args: {
          p_comments?: boolean
          p_email?: boolean
          p_follows?: boolean
          p_orders?: boolean
          p_push?: boolean
          p_sms?: boolean
        }
        Returns: Json
      }
      update_personal_details: {
        Args: {
          p_bio?: string
          p_city?: string
          p_country_iso?: string
          p_date_of_birth?: string
          p_location_city?: string
          p_occupation?: string
          p_phone?: string
          p_region?: string
          p_username?: string
        }
        Returns: Json
      }
      upsert_referral: {
        Args: { p_id: string; p_referred_id: string; p_referrer_id: string }
        Returns: Json
      }
      user_is_super_admin: { Args: { p_user_id: string }; Returns: boolean }
      user_rating: {
        Args: {
          u: Omit<
            Database["public"]["Tables"]["users"]["Row"],
            Database["public"]["Tables"]["users"]["ComputedFields"]
          >
        }
        Returns: number
      }
      worker_admin_list_open_escrows: {
        Args: { p_limit?: number; p_staff_user_id: string }
        Returns: Json
      }
      worker_claim_monthly_boost: {
        Args: { p_listing_id: string; p_user_id: string }
        Returns: Json
      }
      worker_claim_monthly_boost_impl: {
        Args: { p_listing_id: string; p_user_id: string }
        Returns: Json
      }
      worker_get_boost_eligibility: {
        Args: { p_user_id: string }
        Returns: Json
      }
      worker_get_boost_eligibility_impl: {
        Args: { p_user_id: string }
        Returns: Json
      }
      worker_get_gateway_credentials: {
        Args: { p_environment?: string; p_provider_name: string }
        Returns: Json
      }
      worker_get_payment_adapter_config: {
        Args: { p_provider_name: string }
        Returns: Json
      }
      worker_get_topup_payment_details: {
        Args: { p_topup_id: string }
        Returns: Json
      }
      worker_get_withdrawal_payment_details: {
        Args: { p_withdrawal_id: string }
        Returns: Json
      }
      worker_list_boost_tiers: { Args: { p_user_id: string }; Returns: Json }
      worker_list_boost_tiers_impl: {
        Args: { p_user_id: string }
        Returns: Json
      }
      worker_refund_boost: {
        Args: { p_boost_id: string; p_reason: string }
        Returns: Json
      }
      worker_refund_boost_impl: {
        Args: { p_boost_id: string; p_reason: string }
        Returns: Json
      }
      worker_seller_mark_delivered: {
        Args: {
          p_order_id: string
          p_photo_hash: string
          p_photo_url: string
          p_seller_id: string
        }
        Returns: string
      }
      worker_upsert_vault_secret: {
        Args: {
          p_environment: string
          p_key_name: string
          p_provider_id: string
          p_secret_value: string
        }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
